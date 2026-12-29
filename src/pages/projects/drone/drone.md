A small drone I'm building from scratch to learn electronics, control theory and embedded development. I designed the circuit boards, the frame and the flight software myself.

<sub>Hint: Click the model on this page to switch between the final model and the exploded model.</sub> 

## Motor controllers

Each motor has its own electronic speed controller (ESC), so the drone carries four copies of the same board. This was decided since the ESCs were prototyped ahead of time, and it was cheaper to keep the ESCs separate and design the flight computer on top of them. 

- **STSPIN32F0A:** a microcontroller and a three-phase gate driver in one chip
- **Power stage:** six AON7400A MOSFETs, two for each motor phase
- **Sensorless control:** the ESC works out the motor's position from the back-EMF crossings on its undriven phase, so no position sensor is needed

## Flight controller

The flight controller is built around an **STM32H753**. It powers and commands the four ESCs, and has a radio module, a microSD card slot for storage and a camera connector.

Two smaller boards plug in underneath it:

- **Sensor board:** an ICM-40609-D accelerometer and gyroscope, a BMP581 barometer and an LIS2MDL magnetometer
- **COTs TOF Sensor:** an Adafruit VL53L1X TOF sensor for measuring finer distance to the ground
- **Optical flow sensor:** a PMW3901, which looks down through the frame to track movement over the ground

## Flight software

The flight software is written in C++. So far, it reads the accelerometer, gyroscope, barometer and magnetometer, and has the interface for setting the speed of each motor. The barometer's altitude is measured from wherever the drone is switched on.

## Structure

The drone structure consists of a main pocketed  (to save weight) frame. The flight controller sits inside, with the ESCs above it in the four corners, and a lid covers them all. A motor sits at the end of each arm, with a guard around it. The battery is mounted on top of the drone using a pocketed hat, due to space constraints.  

## What's next

This is a work in progress. The first version had everything on a single board, and the current one splits it up into the separate boards above. The main next steps are the flight software and manufacturing the drone. 

The code and board designs are [on GitHub](https://github.com/BananasAmIRite/drone).
