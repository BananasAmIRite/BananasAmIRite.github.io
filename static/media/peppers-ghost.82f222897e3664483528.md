A small holographic widget for my desk. I developed it to learn more about electronics, as well as to spice up my desk setup! It's inspired by [OpenGhost](https://github.com/xanderchinxyz/OpenGhost).

## How it works

The display uses the **Pepper's ghost** illusion. A screen lies flat under the lid, facing up into a 50 mm clear cube. A diagonal surface inside the cube reflects the screen towards you while still letting you see through it, so the image appears to float inside.

## What it shows

- Weather
- Spotify
- Headphone status
- Calendar
- Tasks
- A chicken from Stardew Valley

## Electronics

- **Raspberry Pi Zero 2 W:** the main driver, which gathers the data to show
- **ESP32:** renders the screens, and talks to the Pi over UART and SPI
- **Raspberry Pi AI Camera:** looks out of the front, for gesture recognition
- **Custom PCB:** connects everything together

The whole display draws less than 1.5 A, so it can run off a USB hub.

## Enclosure

The case is a stack of four parts: a base, two middle layers and a lid. The Pi sits in the base, the custom PCB on the first layer, and the screen on the second, right below the cube. Click the model on this page to pull the stack apart, and again to put it back together.

## What's next

This is an ongoing project, and I'll keep adding whatever features I'd like to see on my desk.

The code and CAD files are [on GitHub](https://github.com/BananasAmIRite/peppers-ghost-display).
