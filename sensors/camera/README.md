# prerequisite 
- install Nodejs & npm 
- adjust the .env file with the broker URL and its username and password if required
- change the description of thing, sensor, and feature of interest to reflect the sensors your implementing in sensor-things-controller.ts file 
- use the appropriate library to get the observation from the sensor

# starting the coaty sensor container

```bash
cd sensor4
npm install 
npm run build
npm start
```
# docker file
 
```bash
cd sensor4
docker build sensor 
docker run sensor 
```

