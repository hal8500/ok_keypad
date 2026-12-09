#include <Arduino.h>
#include <Mouse.h>
#include "KeyboardPico.h"
#include <Arduino_JSON.h>
#include <LittleFS.h>
#include <Adafruit_NeoPixel.h>

#include "board_config.h"
#include "action_runner.h"
#include "SerialReader.h"

const String FILE_PATH = "/j.json";

const int NEO_PIX_PIN = 16;

SerialReader sr;

SlotList slotList(NUM_SLOTS);

Adafruit_NeoPixel pixels(1, NEO_PIX_PIN);

void setup() {
  Serial.setTimeout(20);
  Serial.begin(9600);
  LittleFS.begin();
  Keyboard.begin(KeyboardLayout_ja_JP);
  Mouse.begin();
  pixels.begin();

  pinMode(_POWER_LED, OUTPUT);
  digitalWrite(_POWER_LED, 1);

  pinMode(_ACT_LED, OUTPUT);
  digitalWrite(_ACT_LED, 0);

  pinMode(_DRAIN_LED, OUTPUT);
  digitalWrite(_DRAIN_LED, 0);

  loadConfig();

  slotList.onPress(0);
}

uint32_t getLEDColor() {
  const double duration = 40.0;
  double phase = millis() / duration / 1000.0 + 0.3;
  phase = phase - floor(phase);
  return pixels.ColorHSV(int16_t(phase * 65535.0), 255, 4);
}

uint32_t prevColor = 0;

void updateLED(bool executing) {
  uint32_t color = 0;
  if (executing) {
    color = getLEDColor();
  }
  if (prevColor != color) {
    pixels.setPixelColor(0, color);
    pixels.show();
    prevColor = color;
  }
}

void loop() {

  bool executing = slotList.update();
  updateLED(executing);


  if (sr.update()) {
    String line = sr.getLine();
    handleCommand(line);
  }
}

void handleCommand(String &command) {
  Serial.print("command > ");
  Serial.println(command);
  slotList.cancel();

  if (command.startsWith("set ")) {
    set(command);
  } else if (command.startsWith("set_json ")) {
    setJson(command);
  } else if (command == "list") {
    list();
  } else if (command == "list_json") {
    listJson();
  } else if (command == "init") {
    resetConfig();
  } else if (command == "help") {
    help();
  }
}

void set(String &command) {
  char slot_c = command[4];
  int slot = slot_c - '1';

  if (slot < 0 || NUM_SLOTS <= slot) {
    Serial.print("out of slots: ");
    Serial.println(slot);
    return;
  }

  JSONVar json = loadConfigFile();

  if (command.length() < 7) {
    json[slot] = "";
    Serial.print("clear slot[");
    Serial.print(slot + 1);
    Serial.print("]");
    Serial.println(json[slot]);
  } else {
    String str = command.substring(6);
    json[slot] = str;
    Serial.print("set slot[");
    Serial.print(slot + 1);
    Serial.print("] = ");
    Serial.println(json[slot]);
  }

  slotList.loadJson(json);
  saveConfigFile(json);
}

void setJson(String &command) {
  String json_str = command.substring(9);
  JSONVar json = JSON.parse(json_str);

  String res = validateConfigJson(json);
  if (res.equals("ok")) {
    slotList.loadJson(json);
    saveConfigFile(json);
  }
  Serial.println(res);
}

String validateConfigJson(JSONVar &json) {
  String xt = JSON.typeof(json);
  if (xt != "array") {
    Serial.println(xt);
    return "JSONのルート要素は配列である必要があります。";
  }

  return "ok";
}

void list() {
  slotList.printDescription();
}

void listJson() {
  File f = LittleFS.open(FILE_PATH, "r");

  if (!f || !f.available()) {
    Serial.println("failed to open file for reading");
    return;
  }

  Serial.println(f.readString());
  f.close();
}

void resetConfig() {
  JSONVar json = loadDefaultItemsJson();
  slotList.loadJson(json);
  saveConfigFile(json);
}

void loadConfig() {
  JSONVar json = loadConfigFile();
  if (JSON.typeof(json) == "array") {
    slotList.loadJson(json);
  } else {
    resetConfig();
  }
}

JSONVar loadConfigFile() {
  File f = LittleFS.open(FILE_PATH, "r");

  if (!f || !f.available()) {
    Serial.println("failed to open file for reading");
    return nullptr;
  }

  Serial.println("loading items");

  String json_str = f.readString();
  f.close();

  return JSON.parse(json_str);
}

void saveConfigFile(JSONVar &json) {
  File f = LittleFS.open(FILE_PATH, "w");

  if (!f) {
    Serial.println("failed to open file for writing");
    return;
  }

  f.print(JSON.stringify(json));
  f.close();
}

void help() {
  Serial.println(F(R"(
ok_keypad v0.2.0
commands
- list :現在のボタン割り当てを表示します。
- set [slot] [text] :slot番号が押されたときにtextを印字するように設定します。
- help :このメッセージを表示します。

  )"));
}
