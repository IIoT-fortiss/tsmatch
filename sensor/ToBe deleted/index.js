const {spawn} = require ('child_process')

var dataToSend;

const AirQualitySensor= spawn('python', ['grove_air_quality_sensor_v1_3.py']);
const SoundSensor= spawn('python', ['grove_sound_sensor.py']);

AirQualitySensor.stdout.on('data', function(data){

	console.log("Air Quality Sensor...");
	console.log(data.toString());
});
SoundSensor.stdout.on('data', function(data){

	console.log("Sound Sensor ...");
	console.log(data.toString());
});
