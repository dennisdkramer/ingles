#include <windows.h>
#include <shellapi.h>

#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cwchar>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <iterator>
#include <string>
#include <vector>

#include "include/cef_app.h"
#include "include/cef_browser.h"
#include "include/cef_client.h"
#include "include/cef_command_line.h"
#include "include/cef_display_handler.h"
#include "include/cef_frame.h"
#include "include/cef_life_span_handler.h"
#include "include/cef_load_handler.h"
#include "include/cef_process_message.h"
#include "include/cef_render_handler.h"
#include "include/cef_render_process_handler.h"
#include "include/cef_v8.h"
#include "include/wrapper/cef_helpers.h"

namespace fs = std::filesystem;

namespace {

struct Options {
  std::wstring input;
  std::wstring output;
  std::wstring report;
  std::wstring topology_seed;
  int width = 1280;
  int height = 4000;
  int timeout_ms = 30000;
  bool verbose = false;
};

void PrintUsage() {
  std::wcout
      << L"Usage:\n"
      << L"  pass3_layout_optimizer.exe --input <wrapped.html> --output <optimized.html>\n"
      << L"       [--report <report.json>] [--topology-seed <topology.json>]\n"
      << L"       [--width 1280] [--height 4000] [--timeout-ms 30000] [--verbose]\n";
}

std::wstring AbsolutePath(const std::wstring& path) {
  std::error_code ec;
  const fs::path absolute = fs::absolute(fs::path(path), ec);
  return ec ? path : absolute.wstring();
}

bool ParseArgs(Options& options) {
  int argc = 0;
  LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
  if (!argv) {
    return false;
  }

  for (int i = 1; i < argc; ++i) {
    const std::wstring arg = argv[i];
    auto next = [&]() -> std::wstring {
      if (i + 1 < argc) {
        return argv[++i];
      }
      return L"";
    };

    if (arg == L"--input") {
      options.input = next();
    } else if (arg == L"--output") {
      options.output = next();
    } else if (arg == L"--report") {
      options.report = next();
    } else if (arg == L"--topology-seed" || arg == L"--seed") {
      options.topology_seed = next();
    } else if (arg == L"--width") {
      options.width = std::max(320, static_cast<int>(std::wcstol(next().c_str(), nullptr, 10)));
    } else if (arg == L"--height") {
      options.height = std::max(320, static_cast<int>(std::wcstol(next().c_str(), nullptr, 10)));
    } else if (arg == L"--timeout-ms") {
      options.timeout_ms = std::max(1000, static_cast<int>(std::wcstol(next().c_str(), nullptr, 10)));
    } else if (arg == L"--verbose") {
      options.verbose = true;
    } else if (arg == L"--help" || arg == L"-h") {
      LocalFree(argv);
      return false;
    } else {
      std::wcerr << L"Unknown argument: " << arg << L"\n";
      LocalFree(argv);
      return false;
    }
  }

  LocalFree(argv);
  if (options.input.empty() || options.output.empty()) {
    return false;
  }

  options.input = AbsolutePath(options.input);
  options.output = AbsolutePath(options.output);
  options.report = options.report.empty()
                       ? options.output + L".report.json"
                       : AbsolutePath(options.report);
  if (!options.topology_seed.empty()) {
    options.topology_seed = AbsolutePath(options.topology_seed);
  }
  return true;
}

std::string ReadFile(const fs::path& path) {
  std::ifstream stream(path, std::ios::binary);
  if (!stream) {
    return std::string();
  }
  return std::string(std::istreambuf_iterator<char>(stream), std::istreambuf_iterator<char>());
}

std::string JsStringLiteral(const std::string& text) {
  std::string out = "\"";
  for (std::size_t i = 0; i < text.size(); ++i) {
    const unsigned char c = static_cast<unsigned char>(text[i]);
    switch (c) {
      case '\\': out += "\\\\"; break;
      case '"': out += "\\\""; break;
      case '\b': out += "\\b"; break;
      case '\f': out += "\\f"; break;
      case '\n': out += "\\n"; break;
      case '\r': out += "\\r"; break;
      case '\t': out += "\\t"; break;
      default:
        if (c < 0x20) {
          char escaped[7];
          std::snprintf(escaped, sizeof(escaped), "\\u%04x", static_cast<unsigned int>(c));
          out += escaped;
        } else if (c == 0xE2 && i + 2 < text.size()
                   && static_cast<unsigned char>(text[i + 1]) == 0x80
                   && static_cast<unsigned char>(text[i + 2]) == 0xA8) {
          out += "\\u2028";
          i += 2;
        } else if (c == 0xE2 && i + 2 < text.size()
                   && static_cast<unsigned char>(text[i + 1]) == 0x80
                   && static_cast<unsigned char>(text[i + 2]) == 0xA9) {
          out += "\\u2029";
          i += 2;
        } else {
          out.push_back(static_cast<char>(c));
        }
    }
  }
  out += '"';
  return out;
}

bool WriteFile(const std::wstring& path, const std::string& contents) {
  const fs::path output_path(path);
  std::error_code ec;
  if (output_path.has_parent_path()) {
    fs::create_directories(output_path.parent_path(), ec);
  }

  std::ofstream stream(output_path, std::ios::binary | std::ios::trunc);
  if (!stream) {
    return false;
  }
  stream.write(contents.data(), static_cast<std::streamsize>(contents.size()));
  return stream.good();
}

std::wstring FileUrl(const std::wstring& path) {
  std::wstring normalized = AbsolutePath(path);
  std::replace(normalized.begin(), normalized.end(), L'\\', L'/');
  if (normalized.rfind(L"//", 0) == 0) {
    return L"file:" + normalized;
  }
  return L"file:///" + normalized;
}

fs::path ExecutableDirectory() {
  wchar_t buffer[MAX_PATH];
  const DWORD length = GetModuleFileNameW(nullptr, buffer, MAX_PATH);
  return fs::path(std::wstring(buffer, length)).parent_path();
}

std::string JsonEscape(const std::string& value) {
  std::string escaped;
  escaped.reserve(value.size() + 8);
  for (const unsigned char c : value) {
    switch (c) {
      case '"': escaped += "\\\""; break;
      case '\\': escaped += "\\\\"; break;
      case '\b': escaped += "\\b"; break;
      case '\f': escaped += "\\f"; break;
      case '\n': escaped += "\\n"; break;
      case '\r': escaped += "\\r"; break;
      case '\t': escaped += "\\t"; break;
      default:
        if (c < 0x20) {
          char buffer[7];
          std::snprintf(buffer, sizeof(buffer), "\\u%04x",
                           static_cast<unsigned int>(c));
          escaped += buffer;
        } else {
          escaped += static_cast<char>(c);
        }
    }
  }
  return escaped;
}

std::string JsonArray(const std::vector<std::string>& values) {
  std::string json = "[";
  for (size_t i = 0; i < values.size(); ++i) {
    if (i) {
      json += ", ";
    }
    json += "\"" + JsonEscape(values[i]) + "\"";
  }
  json += "]";
  return json;
}

class NativeBridge final : public CefV8Handler {
 public:
  bool Execute(const CefString& name,
               CefRefPtr<CefV8Value> object,
               const CefV8ValueList& arguments,
               CefRefPtr<CefV8Value>& retval,
               CefString& exception) override {
    auto context = CefV8Context::GetCurrentContext();
    auto frame = context ? context->GetFrame() : nullptr;
    if (!frame) {
      exception = "No active frame";
      return false;
    }

    if (name == "finish") {
      auto message = CefProcessMessage::Create("pass3_optimizer_complete");
      auto args = message->GetArgumentList();
      args->SetBool(0, !arguments.empty() && arguments[0]->GetBoolValue());
      args->SetString(1, arguments.size() > 1 ? arguments[1]->GetStringValue() : CefString());
      args->SetString(2, arguments.size() > 2 ? arguments[2]->GetStringValue() : CefString("{}"));
      frame->SendProcessMessage(PID_BROWSER, message);
      retval = CefV8Value::CreateBool(true);
      return true;
    }

    if (name == "log") {
      auto message = CefProcessMessage::Create("pass3_optimizer_log");
      message->GetArgumentList()->SetString(
          0, arguments.empty() ? CefString() : arguments[0]->GetStringValue());
      frame->SendProcessMessage(PID_BROWSER, message);
      retval = CefV8Value::CreateBool(true);
      return true;
    }

    return false;
  }

  IMPLEMENT_REFCOUNTING(NativeBridge);
};
class OptimizerClient final : public CefClient,
                              public CefLifeSpanHandler,
                              public CefLoadHandler,
                              public CefDisplayHandler,
                              public CefRenderHandler {
 public:
  OptimizerClient(const Options& options,
                  const std::string& optimizer_js,
                  int& exit_code)
      : options_(options),
        optimizer_js_(optimizer_js),
        exit_code_(exit_code) {}

  CefRefPtr<CefLifeSpanHandler> GetLifeSpanHandler() override { return this; }
  CefRefPtr<CefLoadHandler> GetLoadHandler() override { return this; }
  CefRefPtr<CefDisplayHandler> GetDisplayHandler() override { return this; }
  CefRefPtr<CefRenderHandler> GetRenderHandler() override { return this; }

  void OnAfterCreated(CefRefPtr<CefBrowser> browser) override {
    browser_ = browser;
  }

  bool DoClose(CefRefPtr<CefBrowser> browser) override {
    return false;
  }

  void OnBeforeClose(CefRefPtr<CefBrowser> browser) override {
    browser_ = nullptr;
    if (!finished_) {
      exit_code_ = 1;
    }
    CefQuitMessageLoop();
  }

  void OnLoadEnd(CefRefPtr<CefBrowser> browser,
                 CefRefPtr<CefFrame> frame,
                 int http_status_code) override {
    if (!frame->IsMain() || injected_) {
      return;
    }
    injected_ = true;

    const std::string bootstrap =
        "window.__PASS3_OPTIMIZER_OPTIONS__={timeoutMs:" +
        std::to_string(options_.timeout_ms) + ",verbose:" +
        (options_.verbose ? "true" : "false") + "};";
    frame->ExecuteJavaScript(CefString(bootstrap + optimizer_js_),
                             CefString("pass3://optimizer.js"), 0);
  }

  void OnLoadError(CefRefPtr<CefBrowser> browser,
                   CefRefPtr<CefFrame> frame,
                   ErrorCode error_code,
                   const CefString& error_text,
                   const CefString& failed_url) override {
    if (!frame->IsMain() || error_code == ERR_ABORTED) {
      return;
    }
    const std::string report =
        "{\"ok\":false,\"error\":\"Page load failed\",\"detail\":\"" +
        JsonEscape(error_text.ToString()) + "\",\"url\":\"" +
        JsonEscape(failed_url.ToString()) + "\"}";
    Finish(false, std::string(), report);
  }

  bool OnConsoleMessage(CefRefPtr<CefBrowser> browser,
                        cef_log_severity_t level,
                        const CefString& message,
                        const CefString& source,
                        int line) override {
    if (level == LOGSEVERITY_ERROR || level == LOGSEVERITY_FATAL) {
      console_errors_.push_back(message.ToString() + " (" +
                               source.ToString() + ":" +
                               std::to_string(line) + ")");
    }
    return false;
  }

  void GetViewRect(CefRefPtr<CefBrowser> browser, CefRect& rect) override {
    rect = CefRect(0, 0, options_.width, options_.height);
  }

  bool GetScreenInfo(CefRefPtr<CefBrowser> browser,
                     CefScreenInfo& screen_info) override {
    screen_info.device_scale_factor = 1.0f;
    screen_info.depth = 24;
    screen_info.depth_per_component = 8;
    screen_info.is_monochrome = false;
    screen_info.rect = CefRect(0, 0, options_.width, options_.height);
    screen_info.available_rect = screen_info.rect;
    return true;
  }

  void OnPaint(CefRefPtr<CefBrowser> browser,
               PaintElementType type,
               const RectList& dirty_rects,
               const void* buffer,
               int width,
               int height) override {
    // Windowless does not mean screenshot-driven. The optimizer uses Blink's
    // layout state directly; the paint buffer is intentionally ignored.
  }

  bool OnProcessMessageReceived(
      CefRefPtr<CefBrowser> browser,
      CefRefPtr<CefFrame> frame,
      CefProcessId source_process,
      CefRefPtr<CefProcessMessage> message) override {
    const std::string name = message->GetName().ToString();
    if (name == "pass3_optimizer_log") {
      if (options_.verbose) {
        std::cout << message->GetArgumentList()->GetString(0).ToString() << "\n";
      }
      return true;
    }

    if (name != "pass3_optimizer_complete") {
      return false;
    }

    auto args = message->GetArgumentList();
    Finish(args->GetBool(0),
           args->GetString(1).ToString(),
           args->GetString(2).ToString());
    return true;
  }

 private:
  void Finish(bool ok, const std::string& html, const std::string& report) {
    if (finished_) {
      return;
    }
    finished_ = true;

    bool final_ok = ok && console_errors_.empty();
    std::string result = report.empty() ? "{}" : report;

    if (final_ok && !WriteFile(options_.output, html)) {
      final_ok = false;
      result = "{\"writeError\":\"Could not write output page\",\"result\":" +
               result + "}";
    }

    const std::string wrapped_report =
        "{\"ok\":" + std::string(final_ok ? "true" : "false") +
        ",\"result\":" + result + ",\"nativeConsoleErrors\":" +
        JsonArray(console_errors_) + "}";

    if (!WriteFile(options_.report, wrapped_report)) {
      final_ok = false;
    }

    exit_code_ = final_ok ? 0 : 1;
    std::cout << (final_ok ? "ok" : "failed") << ": "
              << fs::path(options_.output).string() << "\n";

    if (browser_) {
      browser_->GetHost()->CloseBrowser(true);
    } else {
      CefQuitMessageLoop();
    }
  }

  Options options_;
  std::string optimizer_js_;
  int& exit_code_;
  CefRefPtr<CefBrowser> browser_;
  std::vector<std::string> console_errors_;
  bool injected_ = false;
  bool finished_ = false;

  IMPLEMENT_REFCOUNTING(OptimizerClient);
};

class OptimizerApp final : public CefApp,
                           public CefBrowserProcessHandler,
                           public CefRenderProcessHandler {
 public:
  OptimizerApp(const Options& options, const std::string& optimizer_js)
      : options_(options),
        optimizer_js_(optimizer_js),
        file_url_(FileUrl(options.input)) {}

  CefRefPtr<CefBrowserProcessHandler> GetBrowserProcessHandler() override {
    return this;
  }

  CefRefPtr<CefRenderProcessHandler> GetRenderProcessHandler() override {
    return this;
  }

  void OnBeforeCommandLineProcessing(
      const CefString& process_type,
      CefRefPtr<CefCommandLine> command_line) override {
    command_line->AppendSwitch("disable-gpu");
    command_line->AppendSwitch("disable-gpu-compositing");
    command_line->AppendSwitch("disable-background-timer-throttling");
    command_line->AppendSwitch("disable-renderer-backgrounding");
    command_line->AppendSwitch("allow-file-access-from-files");
    command_line->AppendSwitchWithValue("force-device-scale-factor", "1");
  }

  void OnContextInitialized() override {
    CefWindowInfo window_info;
    window_info.SetAsWindowless(nullptr);

    CefBrowserSettings browser_settings;
    browser_settings.windowless_frame_rate = 1;

    CefRefPtr<OptimizerClient> client(
        new OptimizerClient(options_, optimizer_js_, exit_code_));

    CefString url;
    url.FromWString(file_url_);
    CefBrowserHost::CreateBrowser(window_info, client, url,
                                  browser_settings, nullptr, nullptr);
  }

  void OnContextCreated(CefRefPtr<CefBrowser> browser,
                        CefRefPtr<CefFrame> frame,
                        CefRefPtr<CefV8Context> context) override {
    if (!frame->IsMain()) {
      return;
    }

    CefRefPtr<CefV8Handler> handler(new NativeBridge());
    auto api = CefV8Value::CreateObject(nullptr, nullptr);
    api->SetValue("finish",
                  CefV8Value::CreateFunction("finish", handler),
                  V8_PROPERTY_ATTRIBUTE_NONE);
    api->SetValue("log",
                  CefV8Value::CreateFunction("log", handler),
                  V8_PROPERTY_ATTRIBUTE_NONE);
    context->GetGlobal()->SetValue("__pass3OptimizerNative", api,
                                   V8_PROPERTY_ATTRIBUTE_NONE);
  }

  void OnUncaughtException(CefRefPtr<CefBrowser> browser,
                           CefRefPtr<CefFrame> frame,
                           CefRefPtr<CefV8Context> context,
                           CefRefPtr<CefV8Exception> exception,
                           CefRefPtr<CefV8StackTrace> stack_trace) override {
    if (!frame) {
      return;
    }

    const std::string message =
        exception ? exception->GetMessage().ToString() : "Unknown exception";
    const std::string report =
        "{\"ok\":false,\"error\":\"Uncaught JavaScript exception\","
        "\"message\":\"" + JsonEscape(message) + "\"}";

    auto process_message =
        CefProcessMessage::Create("pass3_optimizer_complete");
    auto args = process_message->GetArgumentList();
    args->SetBool(0, false);
    args->SetString(1, "");
    args->SetString(2, report);
    frame->SendProcessMessage(PID_BROWSER, process_message);
  }

  int exit_code() const {
    return exit_code_;
  }

 private:
  Options options_;
  std::string optimizer_js_;
  std::wstring file_url_;
  int exit_code_ = 0;

  IMPLEMENT_REFCOUNTING(OptimizerApp);
};

}  // namespace

int main() {
  // CEF relaunches this executable for renderer/GPU/utility processes. Let CEF
  // handle those before parsing the optimizer's own command line.
  CefMainArgs main_args(GetModuleHandleW(nullptr));
  {
    CefRefPtr<OptimizerApp> subprocess_app(new OptimizerApp(Options(), ""));
    const int subprocess_exit =
        CefExecuteProcess(main_args, subprocess_app.get(), nullptr);
    if (subprocess_exit >= 0) {
      return subprocess_exit;
    }
  }

  Options options;
  if (!ParseArgs(options)) {
    PrintUsage();
    return 2;
  }

  fs::path optimizer_path =
      ExecutableDirectory() / L"resources" / L"optimizer.js";
  std::string optimizer_js = ReadFile(optimizer_path);
  if (optimizer_js.empty()) {
    optimizer_path = fs::current_path() / L"resources" / L"optimizer.js";
    optimizer_js = ReadFile(optimizer_path);
  }
  if (optimizer_js.empty()) {
    std::cerr << "Could not read resources/optimizer.js\n";
    return 2;
  }

  if (!options.topology_seed.empty()) {
    const std::string seed_json = ReadFile(fs::path(options.topology_seed));
    if (seed_json.empty()) {
      std::wcerr << L"Could not read topology seed: " << options.topology_seed << L"\n";
      return 2;
    }
    optimizer_js =
        "window.__PASS3_TOPOLOGY_SEED__=" + JsStringLiteral(seed_json) + ";\n" +
        optimizer_js;
  }

  CefRefPtr<OptimizerApp> app(new OptimizerApp(options, optimizer_js));

  CefSettings settings;
  settings.no_sandbox = true;
  settings.windowless_rendering_enabled = true;
  settings.multi_threaded_message_loop = false;
  settings.log_severity = LOGSEVERITY_WARNING;
  settings.uncaught_exception_stack_size = 16;

  std::error_code cache_ec;
  fs::path cache_root = fs::temp_directory_path(cache_ec);
  if (cache_ec) {
    cache_root = fs::current_path();
  }
  cache_root /= L"pass3_layout_optimizer_" +
                std::to_wstring(GetCurrentProcessId());
  fs::create_directories(cache_root, cache_ec);
  CefString(&settings.root_cache_path).FromWString(cache_root.wstring());

  if (!CefInitialize(main_args, settings, app.get(), nullptr)) {
    std::cerr << "CEF initialization failed\n";
    return 1;
  }

  CefRunMessageLoop();
  CefShutdown();
  return app->exit_code();
}

