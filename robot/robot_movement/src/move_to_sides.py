import rospy
import time
from nav_msgs.msg import Odometry
from geometry_msgs.msg import Twist
from math import pi

radius = 30
pub = None


def rotate_90_degree():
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
    linear = Twist()
    linear.linear.y = 0.0

    if forward:
        linear.linear.x = 0.06
    else:
        linear.linear.x = -0.06

    if vertical:
        total_time = 8
    else:
        total_time = 3

    start_time = time.time()
    while not rospy.is_shutdown() and ((time.time() - start_time) < total_time):
        pub.publish(linear)
        rospy.Rate(10).sleep()


def move():
    vertical = False
    while True:
        print("Vertical: ", vertical)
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
