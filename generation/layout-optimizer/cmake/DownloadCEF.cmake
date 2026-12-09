# Download and extract the pinned CEF binary distribution.
function(DownloadCEF platform channel version download_dir)
  if(channel STREQUAL "beta")
    set(channel_part "_beta")
  else()
    set(channel_part "")
  endif()

  set(CEF_DISTRIBUTION "cef_binary_${version}_${platform}${channel_part}")
  set(CEF_DOWNLOAD_DIR "${download_dir}")
  file(MAKE_DIRECTORY "${CEF_DOWNLOAD_DIR}")
  set(CEF_ROOT "${CEF_DOWNLOAD_DIR}/${CEF_DISTRIBUTION}" CACHE INTERNAL "CEF_ROOT")

  if(NOT IS_DIRECTORY "${CEF_ROOT}")
    set(CEF_DOWNLOAD_FILENAME "${CEF_DISTRIBUTION}.tar.bz2")
    set(CEF_DOWNLOAD_PATH "${CEF_DOWNLOAD_DIR}/${CEF_DOWNLOAD_FILENAME}")

    if(NOT EXISTS "${CEF_DOWNLOAD_PATH}")
      set(CEF_DOWNLOAD_URL "https://cef-builds.spotifycdn.com/${CEF_DOWNLOAD_FILENAME}")
      string(REPLACE "+" "%2B" CEF_DOWNLOAD_URL_ESCAPED "${CEF_DOWNLOAD_URL}")

      message(STATUS "Downloading ${CEF_DOWNLOAD_FILENAME}.sha1")
      file(DOWNLOAD "${CEF_DOWNLOAD_URL_ESCAPED}.sha1" "${CEF_DOWNLOAD_PATH}.sha1" STATUS SHA_STATUS)
      list(GET SHA_STATUS 0 SHA_STATUS_CODE)
      if(NOT SHA_STATUS_CODE EQUAL 0)
        file(REMOVE "${CEF_DOWNLOAD_PATH}.sha1")
        message(FATAL_ERROR "Failed to download CEF SHA1: ${SHA_STATUS}")
      endif()
      file(READ "${CEF_DOWNLOAD_PATH}.sha1" CEF_SHA1)

      message(STATUS "Downloading ${CEF_DOWNLOAD_FILENAME}")
      file(
        DOWNLOAD "${CEF_DOWNLOAD_URL_ESCAPED}" "${CEF_DOWNLOAD_PATH}"
        EXPECTED_HASH SHA1=${CEF_SHA1}
        SHOW_PROGRESS
        STATUS DOWNLOAD_STATUS
      )
      list(GET DOWNLOAD_STATUS 0 DOWNLOAD_STATUS_CODE)
      if(NOT DOWNLOAD_STATUS_CODE EQUAL 0)
        file(REMOVE "${CEF_DOWNLOAD_PATH}")
        message(FATAL_ERROR "Failed to download CEF: ${DOWNLOAD_STATUS}")
      endif()
    endif()

    message(STATUS "Extracting ${CEF_DOWNLOAD_FILENAME}")
    execute_process(
      COMMAND ${CMAKE_COMMAND} -E tar xzf "${CEF_DOWNLOAD_PATH}"
      WORKING_DIRECTORY "${CEF_DOWNLOAD_DIR}"
      RESULT_VARIABLE EXTRACT_RESULT
    )
    if(NOT EXTRACT_RESULT EQUAL 0)
      message(FATAL_ERROR "Failed to extract CEF: ${EXTRACT_RESULT}")
    endif()
  endif()
endfunction()