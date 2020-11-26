#!/bin/bash

docker build . -t database:1.0
docker run -d -p 5432:5432 --env-file=.env --restart=always database:1.0
