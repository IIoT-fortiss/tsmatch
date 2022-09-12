#!/bin/sh

roslaunch turtlebot3_bringup turtlebot3_rpicamera.launch > /dev/null 2>&1 &

npm install
npm run build
npm start
