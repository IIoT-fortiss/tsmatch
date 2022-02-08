"""
Copyright (C) 2021 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
Detect humans
"""
from __future__ import absolute_import
from __future__ import division
from __future__ import print_function

import argparse
import sys
import time

import cv2
from object_detector import ObjectDetector
from object_detector import ObjectDetectorOptions

import rospy
import argparse
import io
import time
import numpy as np
from matplotlib import cm

from sensor_msgs.msg import CompressedImage

from PIL import Image
from tflite_runtime.interpreter import Interpreter

model = None


def detect(image: Image) -> None:
    """
    Continuously run inference on images acquired from the camera.
    """

    # Variables to calculate FPS
    counter, fps = 0, 0
    start_time = time.time()

    # Visualization parameters
    row_size = 20  # pixels
    left_margin = 24  # pixels
    text_color = (0, 0, 255)  # red
    font_size = 1
    font_thickness = 1
    fps_avg_frame_count = 10

    # Initialize the object detection model
    options = ObjectDetectorOptions(
        num_threads=1,
        score_threshold=0.3,
        max_results=3,
        enable_edgetpu=False)
    detector = ObjectDetector(model_path=model, options=options)

    counter += 1
    image = np.array(image)

    # Run object detection estimation using the model.
    detections = detector.detect(image)
    person_count = 0
    for detection in detections:
        for category in detection.categories:
            if category.label == "person":
                person_count = person_count + 1
            print(category.label)

    print(person_count)
    sys.stdout.flush()
    # Calculate the FPS
    #if counter % fps_avg_frame_count == 0:
    #    end_time = time.time()
    #    fps = fps_avg_frame_count / (end_time - start_time)
    #    start_time = time.time()
#
    ## Show the FPS
    #fps_text = 'FPS = {:.1f}'.format(fps)
    #text_location = (left_margin, row_size)
    #cv2.putText(fps_text, text_location, cv2.FONT_HERSHEY_PLAIN,
    #      font_size, text_color, font_thickness)


def image_received(raw_compressed_image):
    image = Image.open(io.BytesIO(bytearray(raw_compressed_image.data))). \
        convert('RGB')
    # image.save("image" + str(raw_compressed_image.header.stamp) + ".jpeg")

    detect(image=image)


if __name__ == '__main__':
    rospy.init_node('human_detection', anonymous=True)

    parser = argparse.ArgumentParser(
        formatter_class=argparse.ArgumentDefaultsHelpFormatter)
    parser.add_argument(
        '--model',
        help='Path of the object detection model.',
        required=False,
        default='efficientdet_lite0.tflite')
    parser.add_argument(
        '--cameraId', help='Id of camera.', required=False, type=int, default=0)
    parser.add_argument(
        '--frameWidth',
        help='Width of frame to capture from camera.',
        required=False,
        type=int,
        default=640)
    parser.add_argument(
        '--frameHeight',
        help='Height of frame to capture from camera.',
        required=False,
        type=int,
        default=480)
    parser.add_argument(
        '--numThreads',
        help='Number of CPU threads to run the model.',
        required=False,
        type=int,
        default=4)
    parser.add_argument(
        '--enableEdgeTPU',
        help='Whether to run the model on EdgeTPU.',
        action='store_true',
        required=False,
        default=False)
    parser.add_argument(
        '--framerate',
        help='Frame rate',
        required=False,
        type=int,
        default=1)
    args = parser.parse_args()

    model = args.model
    sub = rospy.Subscriber('/raspicam_node/image/compressed', CompressedImage, image_received)

    rospy.spin()
