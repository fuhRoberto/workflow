import { MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'

/** Pointer + long-press drag activation, shared by every sortable list in the app. */
export function useCardSensors() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 10 } }),
  )
}
