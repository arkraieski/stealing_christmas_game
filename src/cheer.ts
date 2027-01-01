// A district keeps its last lights until the final point is gone.
export const lightLayers = 4
export const litLayers = (cheer: number) => Math.ceil(cheer * lightLayers / 100)
export const cheerColors = ['#a2b5cc', '#ff9578', '#ffd675', '#7ce3e9', '#52ffda']

// Indexed by district, from blackout to full cheer.
const localLines = [
  [
    'The summit lights are out. At least we have the moon.',
    'Only a few lights left on the slopes.',
    'They’ve called off the torchlight descent.',
    'Some of the trail lights went out.',
    'First one to the bottom buys the cocoa!',
  ],
  [
    'Nobody even left a porch light on.',
    'The whole street’s gone to bed early.',
    'So much for the holiday decorating contest.',
    'Half my neighbours are checking their fuses.',
    'The houses on this hill compete for the brightest display.',
  ],
  [
    'I’ve never seen the Grand Fir go completely dark.',
    'The last stall is packing up.',
    'Even the market’s closing early.',
    'Did the lights on the fir just go out in patches?',
    'You can see the Grand Fir from the summit.',
  ],
  [
    'The candy canes used to light up the whole street.',
    'The late shoppers have gone home.',
    'All the good window displays are going dark.',
    'The mall’s losing its sparkle.',
    'Meet me under the big bow at Wrap Mall.',
  ],
  [
    'The toy depot’s gone dark. Christmas is cancelled.',
    'Down to the last shift at the depot.',
    'Half the factory windows are dark.',
    'We’re behind on the wrapping line.',
    'Follow the striped chimneys to the toy depot.',
  ],
  [
    'Just the ice creaking now.',
    'Only a few lanterns left out on the ice.',
    'They’ve cancelled the lantern festival.',
    'The fishing huts are starting to go dark.',
    'The lanterns look like stars out on the ice.',
  ],
]
export const localLine = (area: number, cheer: number) => localLines[area][litLayers(cheer)]
