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


def turn(duration):
    linear = Twist()
    linear.linear.y = 0.0
    linear.linear.x = 0.06

    start_time = time.time()
    while not rospy.is_shutdown() and ((time.time() - start_time) < duration):
        pub.publish(linear)
        rospy.Rate(10).sleep()


def move():
    is_long_side = True
    time = None
    while True:
        if is_long_side:
            time = 12
        else:
            time = 5
        turn(time)
        rotate_90_degree()
        is_long_side = not is_long_side

    # spin() simply keeps python from exiting until this node is stopped
    rospy.spin()


if __name__ == '__main__':
    rospy.init_node('robot_movement', anonymous=True)
    pub = rospy.Publisher('/cmd_vel', Twist, queue_size=1)

    move()
