#ifndef OK_BOARD_CONFIG_H
#define OK_BOARD_CONFIG_H

#include <Arduino.h>

// 書き込むデバイスに合わせてどちらか一方を有効にしてください
#if !defined(DEVICE_KEYPAD_12) && !defined(DEVICE_AUTO_KEY)
#define DEVICE_KEYPAD_12
// #define DEVICE_AUTO_KEY
#endif

#if defined(DEVICE_KEYPAD_12) && defined(DEVICE_AUTO_KEY)
#error "DEVICE_KEYPAD_12 と DEVICE_AUTO_KEY の両方を同時に有効にすることはできません。"
#endif

#if !defined(DEVICE_KEYPAD_12) && !defined(DEVICE_AUTO_KEY)
#error "DEVICE_KEYPAD_12 または DEVICE_AUTO_KEY のどちらか一方を有効にしてください。"
#endif

#define FIRMWARE_VERSION "2.0.0"

#ifdef DEVICE_KEYPAD_12

#define DEVICE_TYPE_NAME "keypad_12"
constexpr size_t NUM_SLOTS = 9;
constexpr bool SUPPORTS_BUTTON_ASSIGN = true;
constexpr bool SUPPORTS_RGB_LED = false;

// 12ボタン基板リビジョン（V1 または V2）
#define KEYPAD_HW_V2

//----------------------------------------//
// AE_KEYPAD4X3   ------   RP2040         //
//                                        //
//   |>        <------       3.3V         //
//   X         ------>       GP17 | GP21  //
//   Y         ------>       GP18 | GP22  //
//   Z         ------>       GP19 | GP23  //
//   A         <------       GP20 | GP24  //
//   B         <------       GP21 | GP25  //
//   C         <------       GP22 | GP26  //
//   D         <------       GP26 | GP27  //
//----------------------------------------//

constexpr char CANCEL_KEY = '*';
constexpr byte ROWS = 4;
constexpr byte COLS = 3;
constexpr byte NUM_KEYS = ROWS * COLS;

#ifdef KEYPAD_HW_V1
constexpr byte PIN_KEY_X = 17;
constexpr byte PIN_KEY_Y = 18;
constexpr byte PIN_KEY_Z = 19;
constexpr byte PIN_KEY_A = 20;
constexpr byte PIN_KEY_B = 21;
constexpr byte PIN_KEY_C = 22;
constexpr byte PIN_KEY_D = 26;

constexpr byte PIN_POWER_LED = 25;
constexpr byte PIN_ACT_LED = 2;
constexpr byte PIN_DRAIN_LED = 3;
#else
constexpr byte PIN_KEY_X = 21;
constexpr byte PIN_KEY_Y = 22;
constexpr byte PIN_KEY_Z = 23;
constexpr byte PIN_KEY_A = 24;
constexpr byte PIN_KEY_B = 25;
constexpr byte PIN_KEY_C = 26;
constexpr byte PIN_KEY_D = 27;

constexpr byte PIN_POWER_LED = 2;
constexpr byte PIN_ACT_LED = 5;
constexpr byte PIN_DRAIN_LED = 3;
#endif

#endif // DEVICE_KEYPAD_12

#ifdef DEVICE_AUTO_KEY

#define DEVICE_TYPE_NAME "auto_key"
constexpr size_t NUM_SLOTS = 1;
constexpr bool SUPPORTS_BUTTON_ASSIGN = false;
constexpr bool SUPPORTS_RGB_LED = true;

// Waveshare RP2040-One / RP2350-One オンボード NeoPixel
constexpr int NEO_PIX_PIN = 16;
// 255は眩しすぎるため約10%の輝度に抑える
constexpr uint8_t NEO_PIX_BRIGHTNESS = 25;
// USB認識安定のための起動時ウェイト(ms)
constexpr unsigned long AUTO_KEY_BOOT_DELAY_MS = 1000;

#endif // DEVICE_AUTO_KEY

#endif
