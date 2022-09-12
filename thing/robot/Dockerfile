FROM ros:noetic-robot

WORKDIR /opt/robot

# update. upgrade packages
RUN apt-get update && \
    apt-get upgrade -y

# install required linux packages
RUN apt-get install -y apt-utils python3.8 python3-pip python3-dev make g++ nodejs npm curl \
    sudo bash nano git python3-rospy libraspberrypi-bin libraspberrypi-dev

# install required python packages
RUN pip3 install --upgrade setuptools wheel pyserial adafruit-io \
        numpy Pillow tflite_runtime matplotlib opencv-python

# copy files
COPY . .

# run entrypoint file
RUN bash -c "chmod +x entrypoint.sh && ./entrypoint.sh"

# install dependencies, build and run the application
RUN npm install

RUN npm run build

CMD npm start
