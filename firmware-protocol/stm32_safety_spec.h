/*
 * AquaMonitor STM32F103C8T6 Local Safety Reference Header
 * Enforce all electrical and hydraulic safety rules inside STM32 firmware
 * independent of Wi-Fi / ESP8266 connectivity.
 */

#ifndef AQUAMONITOR_SAFETY_SPEC_H
#define AQUAMONITOR_SAFETY_SPEC_H

#include <stdbool.h>
#include <stdint.h>

typedef struct {
  bool ls01_valid;
  float t1_level_pct;
  bool ls02_valid;
  float t2_level_pct;
  bool ls03_valid;
  float t3_level_pct;

  bool fs01_valid;
  float fs01_lpm;
  bool fs02_valid;
  float fs02_lpm;

  bool cs01_valid;
  float pump_current_amps;

  bool valve1_open;
  bool valve2_open;
  bool pump_running;
  uint32_t pump_runtime_sec;
} stm32_system_state_t;

/* Local safety rules STM32 must evaluate every control loop tick */
static inline bool stm32_is_pump_allowed(const stm32_system_state_t* s, float min_t1_pct,
                                         float max_amps, uint32_t max_runtime_sec) {
  if (!s->ls01_valid || s->t1_level_pct < min_t1_pct) return false; /* Rule: Check source tank */
  if (!s->valve1_open && !s->valve2_open) return false;               /* Rule: Never run with both valves closed */
  if (s->valve1_open && s->valve2_open) return false;                 /* Rule: Sequential 1-pipeline mode */
  if (s->cs01_valid && s->pump_current_amps > max_amps) return false; /* Rule: Overcurrent trip */
  if (s->pump_runtime_sec >= max_runtime_sec) return false;           /* Rule: Max pump runtime */
  return true;
}

#endif
