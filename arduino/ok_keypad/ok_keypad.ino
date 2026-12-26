#include <Arduino.h>
#include <Mouse.h>
#include <Arduino_JSON.h>
#include <LittleFS.h>

#include "board_config.h"
#include "device_driver.h"
#include "keyboard_jp.h"
#include "slot_executor.h"
#include "SerialReader.h"

const String FILE_PATH = "/j.json";

SerialReader sr;
SlotList slotList(NUM_SLOTS);

void loadConfig();
void resetConfig();
void handleCommand(String &command);
void runSlotCommand(String &command);
void execTempJsonCommand(String &command);
void setSlotText(String &command);
void setJson(String &command);
String validateConfigJson(JSONVar &json);
void listSlots();
void listJson();
void sendDeviceInfo();
JSONVar loadConfigFile();
void saveConfigFile(JSONVar &json);
void printHelp();

void setup() {
  Serial.setTimeout(20);
  Serial.begin(9600);
  LittleFS.begin();
  Keyboard.begin(KeyboardLayout_ja_JP);
  Mouse.begin();

  loadConfig();
  deviceSetup(slotList);
}

void loop() {
  deviceLoop(slotList);
  slotList.update();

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
    setSlotText(command);
  } else if (command.startsWith("set_json ")) {
    setJson(command);
  } else if (command.startsWith("exec_json ")) {
    execTempJsonCommand(command);
  } else if (command == "run" || command.startsWith("run ")) {
    runSlotCommand(command);
  } else if (command == "cancel") {
    Serial.println("canceled");
  } else if (command == "list") {
    listSlots();
  } else if (command == "list_json") {
    listJson();
  } else if (command == "device_info") {
    sendDeviceInfo();
  } else if (command == "init") {
    resetConfig();
  } else if (command == "help") {
    printHelp();
  } else if (command.length() > 0) {
    Serial.print("unknown command: ");
    Serial.println(command);
  }
}

void runSlotCommand(String &command) {
  int slotNum = 1;
  if (command.startsWith("run ")) {
    String arg = command.substring(4);
    arg.trim();
    bool validNumber = arg.length() > 0;
    for (size_t i = 0; i < arg.length(); i++) {
      if (!isDigit(arg[i])) {
        validNumber = false;
        break;
      }
    }
    if (!validNumber) {
      Serial.print("invalid slot: ");
      Serial.println(arg);
      return;
    }
    slotNum = arg.toInt();
  }

  if (slotNum < 1 || (int)NUM_SLOTS < slotNum) {
    Serial.print("out of slots: ");
    Serial.println(slotNum);
    return;
  }

  slotList.runSlot((size_t)(slotNum - 1));
}

void execTempJsonCommand(String &command) {
  String json_str = command.substring(10);
  json_str.trim();
  if (json_str.length() == 0) {
    Serial.println("invalid exec_json payload");
    return;
  }

  JSONVar json = JSON.parse(json_str);
  if (JSON.typeof(json) == "undefined") {
    Serial.println("invalid json");
    return;
  }

  slotList.execTempJson(json);
}

void setSlotText(String &command) {
  char slot_c = command[4];
  int slot = slot_c - '1';

  if (slot < 0 || (int)NUM_SLOTS <= slot) {
    Serial.print("out of slots: ");
    Serial.println(slot);
    return;
  }

  JSONVar json = loadConfigFile();
  JSONVar slotsTarget = json;
  bool isV2Object = (JSON.typeof(json) == "object" && json.hasOwnProperty("slots") && JSON.typeof(json["slots"]) == "array");

  if (isV2Object) {
    slotsTarget = json["slots"];
  } else if (JSON.typeof(json) != "array") {
    slotsTarget = loadDefaultItemsJson();
    json = slotsTarget;
  }

  if (command.length() < 7) {
    slotsTarget[slot] = "";
    Serial.print("clear slot[");
    Serial.print(slot + 1);
    Serial.print("]");
    Serial.println(slotsTarget[slot]);
  } else {
    String str = command.substring(6);
    slotsTarget[slot] = str;
    Serial.print("set slot[");
    Serial.print(slot + 1);
    Serial.print("] = ");
    Serial.println(slotsTarget[slot]);
  }

  if (isV2Object) {
    json["slots"] = slotsTarget;
  } else {
    json = slotsTarget;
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
  String rootType = JSON.typeof(json);
  if (rootType == "array") {
    return "ok";
  }
  if (rootType == "object" && json.hasOwnProperty("slots") && JSON.typeof(json["slots"]) == "array") {
    return "ok";
  }

  return "設定JSONは配列、または slots 配列を含むオブジェクトである必要があります。";
}

void listSlots() {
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

void sendDeviceInfo() {
  JSONVar info;
  info["deviceType"] = DEVICE_TYPE_NAME;
  info["slotCount"] = (int)NUM_SLOTS;
  info["supportsButtonAssign"] = SUPPORTS_BUTTON_ASSIGN;
  info["supportsRgbLed"] = SUPPORTS_RGB_LED;
  info["firmwareVersion"] = FIRMWARE_VERSION;
  Serial.println(JSON.stringify(info));
}

void resetConfig() {
  JSONVar config;
  config["version"] = 2;
  config["deviceType"] = DEVICE_TYPE_NAME;
  JSONVar defaultSlots = loadDefaultItemsJson();
  config["slots"] = defaultSlots;

  slotList.loadJson(config);
  saveConfigFile(config);
}

void loadConfig() {
  JSONVar json = loadConfigFile();
  if (validateConfigJson(json).equals("ok")) {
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

void printHelp() {
  Serial.println(F("ok_keypad v" FIRMWARE_VERSION));
  Serial.println(F(R"(commands
- device_info :デバイスの種別と対応機能をJSONで返します。
- list :現在のボタン割り当てを表示します。
- list_json :現在の設定JSONを返します。
- set [slot] [text] :slot番号が押されたときにtextを印字するように設定します。
- set_json [json] :設定JSONを保存して適用します。
- exec_json [json] :1スロット分のJSONを保存せずにRAM上で1回テスト実行します。
- run [slot] :指定したslot番号（省略時は1）をテスト実行します。
- cancel :実行中のマクロやLED表示を停止します。
- init :初期設定にリセットします。
- help :このメッセージを表示します。
  )"));
}
