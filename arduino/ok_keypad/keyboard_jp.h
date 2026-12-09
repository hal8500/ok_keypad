/*
  keyboard_jp.h

  Based on KeyboardPicoJP by HisashiKato and Keyboard/HID_Keyboard from arduino-pico
  by Earle F. Philhower, III <earlephilhower@yahoo.com>.
  Adapted for arduino-pico 6.x (<USB.h>).

  Main Arduino Library Copyright (c) 2015, Arduino LLC
  Original code (pre-library): Copyright (c) 2011, Peter Barrett

  This library is free software; you can redistribute it and/or
  modify it under the terms of the GNU Lesser General Public
  License as published by the Free Software Foundation; either
  version 2.1 of the License, or (at your option) any later version.

  This library is distributed in the hope that it will be useful,
  but WITHOUT ANY WARRANTY; without even the implied warranty of
  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU
  Lesser General Public License for more details.

  You should have received a copy of the GNU Lesser General Public
  License along with this library; if not, write to the Free Software
  Foundation, Inc., 51 Franklin St, Fifth Floor, Boston, MA  02110-1301  USA
*/

#pragma once

#ifdef USE_TINYUSB
#error keyboard_jp is not compatible with Adafruit TinyUSB
#endif

#include <Arduino.h>

// ja_JP specific HID Usage IDs
#define KEY_JP_KANJI         0x35
#define KEY_JP_BACKSLASH     0x87
#define KEY_JP_HIRAGANA      0x88
#define KEY_JP_YEN           0x89
#define KEY_JP_HENKAN        0x8A
#define KEY_JP_MUHENKAN      0x8B
#define KEY_JP_PC98_KP_COMMA 0x8C

extern const uint16_t KeyboardLayout_ja_JP[128];
extern const uint16_t KeyboardJpLayout_en_US[128];

typedef struct {
  uint8_t modifiers;
  uint8_t reserved;
  uint8_t keys[6];
} JpKeyReport;

class KeyboardJp : public Print {
public:
  typedef void (*LedCallbackFcn)(bool numlock, bool capslock, bool scrolllock, bool compose, bool kana, void *cbData);

  KeyboardJp();
  void begin(const uint16_t *layout = KeyboardLayout_ja_JP);
  void end();

  size_t write(uint8_t c) override;
  size_t write(const uint8_t *buffer, size_t size) override;
  size_t press(uint8_t k);
  size_t release(uint8_t k);

  size_t writeID(uint8_t k);
  size_t pressID(uint8_t k);
  size_t releaseID(uint8_t k);
  void releaseAll();

  size_t consumerPress(uint16_t k);
  size_t consumerRelease();

  void onLED(LedCallbackFcn fcn, void *cbData = nullptr);
  LedCallbackFcn _ledCB;
  void *_ledCBdata;

private:
  JpKeyReport _keyReport;
  const uint16_t *_asciimap;
  uint8_t _id = 0;
  uint8_t _idConsumer = 0;
  bool _running = false;

  size_t addKeyToReport(uint8_t usage);
  size_t removeKeyFromReport(uint8_t usage);
  void sendReport(JpKeyReport *keys);
  void sendConsumerReport(uint16_t key);
};

extern KeyboardJp Keyboard;
