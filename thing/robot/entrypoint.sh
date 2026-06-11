#!/bin/bash

# set ros network parameters
echo "export ROS_MASTER_URI=http://10.0.32.39:11311" >> ~/.bashrc && \
    echo "export ROS_HOSTNAME=10.0.33.47" >> ~/.bashrc && \
    echo "source /opt/ros/noetic/setup.bash" >> ~/.bashrc && \
    source ~/.bashrc

# install raspicam_node ros node
cd ~ && \
    mkdir -p catkin_ws && cd catkin_ws && mkdir -p src && cd src && \
    source /opt/ros/noetic/setup.bash && \
    git clone https://github.com/UbiquityRobotics/raspicam_node.git && \
    echo "yaml https://raw.githubusercontent.com/UbiquityRobotics/rosdep/master/raspberry-pi.yaml" >> /etc/ros/rosdep/sources.list.d/20-default.list && \
    rosdep update && \
    cd .. && rosdep install --from-paths src --ignore-src --rosdistro=noetic -y && \
    catkin_make

# install sensor_msgs ros package
roslocate info sensor_msgs > /tmp/sensor_msgs.rosinstall && \
    rosinstall /opt/ros/noetic /tmp/sensor_msgs.rosinstall

sed -i 's/yaml.load/yaml.safe_load/g' /opt/ros/noetic/setup.sh

# source ros runnables
source /opt/ros/noetic/setup.bash
