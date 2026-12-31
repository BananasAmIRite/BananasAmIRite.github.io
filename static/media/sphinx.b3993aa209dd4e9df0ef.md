Sphinx is a propeller-powered lander that takes off and lands vertically, built by **MIT Rocket Team**, primarily used as a controls testbed for the Asteria project, a bipropellant lander designed to hop to 50 meters and down. I developed its control algorithms and primary flight software.

## The vehicle

- **Propulsion:** a set of contra-rotating propellers
- **Steering:** a 10-degree gimbal in two axes
- **Navigation:** IMU, barometric altimeter, rangefinder, magnetometer, onboard GPS

Together, these let Sphinx lift itself, hover under control and navigate autonomously.


## Code

The flight software is [on GitHub](https://github.com/MIT-Rocket-Team/LPC_Sphinx-FSW).
