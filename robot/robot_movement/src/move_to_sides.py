"""
Copyright (C) 2021 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
Moving the TurtleBot3 Burger robot on the table in a rule-based fashion
"""

import rospy
import time
from nav_msgs.msg import Odometry
from geometry_msgs.msg import Twist
from math import pi

radius = 30
pub = None

def rotate_90_degree():
    """
    rotate the robot 90 degrees clockwise
    """
    rotation = Twist()

    total_time = 5
    start_time = time.time()
    while not rospy.is_shutdown() and ((time.time() - start_time) < total_time):
        rotation.linear.x = 0.0
        rotation.linear.y = 0.0
        rotation.angular.z = pi / 2 / total_time

        pub.publish(rotation)
        rospy.Rate(10).sleep()

def move_linearly(forward, vertical):
    """
    move the robot linearly on the table based on a rule based algorithm

    :param forward: decides whether robot goes forward or backward
    :param vertical: decides whether the robot moves on the longer(vertical)
    part of the table or shorter
    """
    linear = Twist()
    linear.linear.y = 0.0

    # set linear speed
    if forward:
        linear.linear.x = 0.06
    else:
        linear.linear.x = -0.06

    # set duration
    if vertical:
        total_time = 8
    else:
        total_time = 3

    # move the robot
    start_time = time.time()
    while not rospy.is_shutdown() and ((time.time() - start_time) < total_time):
        pub.publish(linear)
        rospy.Rate(10).sleep()


def move():
    """
    Move the robot continuously around the table
    """
    vertical = False
    while True:
        move_linearly(True, vertical)
        move_linearly(False, vertical)
        rotate_90_degree()
        vertical = not vertical

    # spin() simply keeps python from exiting until this node is stopped
    rospy.spin()


if __name__ == '__main__':
    rospy.init_node('robot_movement', anonymous=True)
    pub = rospy.Publisher('/cmd_vel', Twist, queue_size=1)

    move()
