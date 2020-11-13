#!/bin/sh

docker build . -t thing:1.0
docker run --privileged --restart=always -t thing:1.0
