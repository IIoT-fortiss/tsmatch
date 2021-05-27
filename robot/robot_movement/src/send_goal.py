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


def movebase_client(pos_x, pos_y, or_w):
    client = actionlib.SimpleActionClient('move_base', MoveBaseAction)
    client.wait_for_server()

    goal = MoveBaseGoal()
    goal.target_pose.header.frame_id = "map"
    goal.target_pose.header.stamp = rospy.Time.now()
    goal.target_pose.pose.position.x = pos_x
    goal.target_pose.pose.position.y = pos_y
    # goal.target_pose.pose.orientation = Quaternion(*(quaternion_from_euler(0, 0, 1 * math.pi / 180, axes='sxyz')))
    goal.target_pose.pose.orientation.w = or_w

    client.send_goal(goal)
    wait = client.wait_for_result()
    if not wait:
        rospy.logerr("Action server not available!")
        rospy.signal_shutdown("Action server not available!")
    else:
        return client.get_result()


if __name__ == '__main__':
    try:
        rospy.init_node('movebase_client_py')

        while True:
            pos_x = random.uniform(0.0, 0.5)
            pos_y = random.uniform(0.0, 0.5)
            or_w = random.uniform(0.0, 0.5)

            rospy.loginfo("Executing the following goal. pos_x: " +
                          str(pos_x) + ", pos_y: " + str(pos_y) + ", or_w: " + str(or_w))
            result = movebase_client(pos_x, pos_y, or_w)
            if result:
                rospy.loginfo("Goal execution done!")

            rospy.loginfo("Waiting for 2 seconds before executing next goal...")
            rospy.sleep(2)

    except rospy.ROSInterruptException:
        rospy.loginfo("Navigation test finished.")
