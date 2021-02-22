#!/bin/sh

docker build . -t thing:1.0
docker run -d --privileged --restart=always -t thing:1.0
