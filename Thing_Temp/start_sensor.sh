#!/bin/sh

docker stop $(docker ps -a -q)
docker rm $(docker ps -a -q)

docker build . -t thing:1.0
docker run -t thing:1.0
