#!/bin/sh

roslaunch turtlebot3_bringup turtlebot3_rpicamera.launch > /dev/null 2>&1 &

docker build . -t robot_coaty_agent:1.0
docker run -d --privileged --restart=always -t robot_coaty_agent:1.0
