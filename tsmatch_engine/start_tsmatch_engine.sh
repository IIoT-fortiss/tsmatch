#!/bin/bash

docker build . -t tsmatch-engine:1.0
docker run -d -p 5000:5000 --env-file=.env --restart=always tsmatch-engine:1.0
