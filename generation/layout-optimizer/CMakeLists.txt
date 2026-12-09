cmake_minimum_required(VERSION 3.21)

project(pass3_layout_optimizer LANGUAGES CXX)

# Windows-first prototype. The optimizer itself is platform-neutral JavaScript;
# the native shell currently targets Windows so CEF can be embedded without a
# separate helper executable.
if(NOT WIN32)
  message(FATAL_ERROR "This prototype currently supports Windows only.")
endif()

set(CMAKE_CONFIGURATION_TYPES Debug Release)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Keep the CEF version explicit so layout measurements are reproducible.
set(CEF_VERSION "158.0.6+g23f1736+chromium-158.0.8127.89" CACHE STRING "CEF binary distribution version")
set(CEF_CHANNEL "" CACHE STRING "CEF channel: empty for stable, beta for beta")
set(CEF_PLATFORM "windows64")

option(USE_SANDBOX "Enable the CEF sandbox" OFF)
option(USE_ATL "Enable ATL support" OFF)

set(CMAKE_MODULE_PATH ${CMAKE_MODULE_PATH} "${CMAKE_CURRENT_SOURCE_DIR}/cmake")
include(DownloadCEF)
DownloadCEF("${CEF_PLATFORM}" "${CEF_CHANNEL}" "${CEF_VERSION}" "${CMAKE_CURRENT_SOURCE_DIR}/third_party/cef")

set(CMAKE_MODULE_PATH ${CMAKE_MODULE_PATH} "${CEF_ROOT}/cmake")
find_package(CEF REQUIRED)

add_subdirectory(${CEF_LIBCEF_DLL_WRAPPER_PATH} libcef_dll_wrapper)

set(OPTIMIZER_TARGET pass3_layout_optimizer)
set(OPTIMIZER_SOURCES
  src/main.cpp
)

add_executable(${OPTIMIZER_TARGET} ${OPTIMIZER_SOURCES})
SET_EXECUTABLE_TARGET_PROPERTIES(${OPTIMIZER_TARGET})

ADD_LOGICAL_TARGET("libcef_lib" "${CEF_LIB_DEBUG}" "${CEF_LIB_RELEASE}")
add_dependencies(${OPTIMIZER_TARGET} libcef_dll_wrapper)
target_link_libraries(${OPTIMIZER_TARGET}
  libcef_lib
  libcef_dll_wrapper
  shell32
  ${CEF_STANDARD_LIBS}
)

SET_CEF_TARGET_OUT_DIR()
set_target_properties(${OPTIMIZER_TARGET} PROPERTIES
  RUNTIME_OUTPUT_DIRECTORY "${CEF_TARGET_OUT_DIR}"
)

COPY_FILES("${OPTIMIZER_TARGET}" "${CEF_BINARY_FILES}" "${CEF_BINARY_DIR}" "${CEF_TARGET_OUT_DIR}")
COPY_FILES("${OPTIMIZER_TARGET}" "${CEF_RESOURCE_FILES}" "${CEF_RESOURCE_DIR}" "${CEF_TARGET_OUT_DIR}")

add_custom_command(
  TARGET ${OPTIMIZER_TARGET}
  POST_BUILD
  COMMAND ${CMAKE_COMMAND} -E make_directory "${CEF_TARGET_OUT_DIR}/resources"
  COMMAND ${CMAKE_COMMAND} -E make_directory "${CEF_TARGET_OUT_DIR}/test"
  VERBATIM
)
COPY_SINGLE_FILE("${OPTIMIZER_TARGET}"
  "${CMAKE_CURRENT_SOURCE_DIR}/resources/optimizer.js"
  "${CEF_TARGET_OUT_DIR}/resources/optimizer.js")
COPY_SINGLE_FILE("${OPTIMIZER_TARGET}"
  "${CMAKE_CURRENT_SOURCE_DIR}/test/fixture.html"
  "${CEF_TARGET_OUT_DIR}/test/fixture.html")
COPY_SINGLE_FILE("${OPTIMIZER_TARGET}"
  "${CMAKE_CURRENT_SOURCE_DIR}/test/fixture-advanced.html"
  "${CEF_TARGET_OUT_DIR}/test/fixture-advanced.html")
COPY_SINGLE_FILE("${OPTIMIZER_TARGET}"
  "${CMAKE_CURRENT_SOURCE_DIR}/test/seed-fixture.html"
  "${CEF_TARGET_OUT_DIR}/test/seed-fixture.html")
COPY_SINGLE_FILE("${OPTIMIZER_TARGET}"
  "${CMAKE_CURRENT_SOURCE_DIR}/test/seed-fixture.json"
  "${CEF_TARGET_OUT_DIR}/test/seed-fixture.json")
COPY_SINGLE_FILE("${OPTIMIZER_TARGET}"
  "${CMAKE_CURRENT_SOURCE_DIR}/test/metric-fixture.html"
  "${CEF_TARGET_OUT_DIR}/test/metric-fixture.html")
COPY_SINGLE_FILE("${OPTIMIZER_TARGET}"
  "${CMAKE_CURRENT_SOURCE_DIR}/test/metric-fixture.json"
  "${CEF_TARGET_OUT_DIR}/test/metric-fixture.json")
COPY_SINGLE_FILE("${OPTIMIZER_TARGET}"
  "${CMAKE_CURRENT_SOURCE_DIR}/test/run-tests.ps1"
  "${CEF_TARGET_OUT_DIR}/test/run-tests.ps1")

PRINT_CEF_CONFIG()