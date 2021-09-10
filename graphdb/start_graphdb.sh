#!/bin/bash

docker build . -t graphdb:1.0
docker run -d --restart=always graphdb:1.0
