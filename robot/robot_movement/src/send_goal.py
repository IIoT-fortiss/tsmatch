"""
Copyright (C) 2021 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
Moving the TurtleBot3 Burger robot on the table using coordinates
"""

# resources used:
# - https://hotblackrobotics.github.io/en/blog/2018/01/29/seq-goals-py/
# - https://emanual.robotis.com/docs/en/platform/turtlebot3/navigation/#navigation
# - http://wiki.ros.org/Books/ROS_Robot_Programming_English

import math
import random
import rospy
import actionlib
from move_base_msgs.msg import MoveBaseAction, MoveBaseGoal
from geometry_msgs.msg import Quaternion
from tf.transformations import quaternion_from_euler


def movebase_client(goal):
    """
    Capture published target positions and execute them

    :param goal: target position
    """
    client = actionlib.SimpleActionClient('move_base', MoveBaseAction)
    client.wait_for_server()

    print("A new goal has arrived. Executing the goal...")
    client.send_goal(goal)
    result = client.wait_for_result()
    if not result:
        rospy.logerr("Action server not available!")
        rospy.signal_shutdown("Action server not available!")
        return false
    else:
        rospy.loginfo("Goal execution done!")
        return client.get_result()


if __name__ == '__main__':
    try:
        rospy.init_node('movebase_client_py')

        # set 2 target positions on the sides of the table and move the robot in between constantly
        right_side = MoveBaseGoal()
        right_side.target_pose.header.frame_id = "map"
        right_side.target_pose.header.stamp = rospy.Time.now()
        right_side.target_pose.pose.orientation.w = 0.980487585067749
        right_side.target_pose.pose.orientation.z = -0.19652919471263885
        right_side.target_pose.pose.position.x = 0.4169676899909973
        right_side.target_pose.pose.position.y = 0.5996743440628052

        left_side = MoveBaseGoal()
        left_side.target_pose.header.frame_id = "map"
        left_side.target_pose.header.stamp = rospy.Time.now()
        left_side.target_pose.pose.orientation.w = 0.976936399936676
        left_side.target_pose.pose.orientation.z = -0.21343891322612762
        left_side.target_pose.pose.position.x = 0.1879069060087204
        left_side.target_pose.pose.position.y = 0.06740378588438034

        while True:
            movebase_client(right_side)
            rospy.sleep(2)
            movebase_client(left_side)

    except rospy.ROSInterruptException:
        rospy.loginfo("Navigation test finished.")
