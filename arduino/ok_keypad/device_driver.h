#ifndef OK_DEVICE_DRIVER_H
#define OK_DEVICE_DRIVER_H

#include <Arduino.h>

class SlotList;

void deviceSetup(SlotList &slotList);
void deviceLoop(SlotList &slotList);

void deviceLedSetRunningDefault();
void deviceLedSetRgb(uint8_t r, uint8_t g, uint8_t b);
void deviceLedOff();

#endif
