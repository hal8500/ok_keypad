#include "board_config.h"

#ifdef DEVICE_AUTO_KEY

#include <Adafruit_NeoPixel.h>
#include "device_driver.h"
#include "slot_executor.h"

namespace {

// Waveshare RP2040-One / RP2350-One オンボード WS2812 は RGB 順
Adafruit_NeoPixel pixels(1, NEO_PIX_PIN, NEO_RGB + NEO_KHZ800);
bool hasLedState = false;
uint32_t prevColor = 0;

void applyPixelColor(uint32_t color) {
  if (hasLedState && prevColor == color) {
    return;
  }
  pixels.setPixelColor(0, color);
  pixels.show();
  prevColor = color;
  hasLedState = true;
}

} // namespace

void deviceSetup(SlotList &slotList) {
  pixels.begin();
  pixels.setBrightness(NEO_PIX_BRIGHTNESS);
  deviceLedOff();

  delay(AUTO_KEY_BOOT_DELAY_MS);
  slotList.onPress(0);
}

void deviceLoop(SlotList &slotList) {
  (void)slotList;
}

void deviceLedSetRunningDefault() {
  deviceLedSetRgb(255, 0, 0);
}

void deviceLedSetRgb(uint8_t r, uint8_t g, uint8_t b) {
  applyPixelColor(pixels.Color(r, g, b));
}

void deviceLedOff() {
  applyPixelColor(0);
}

#endif // DEVICE_AUTO_KEY
