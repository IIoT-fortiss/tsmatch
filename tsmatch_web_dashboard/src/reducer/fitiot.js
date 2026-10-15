const initialState = {
  status: null, // { state, sensors, readings_per_min, active_requests, ts }
};

const fitiot = (state = initialState, action) => {
  switch (action.type) {
    case 'UPDATE_FITIOT_STATUS':
      return { ...state, status: action.status };
    case 'CLEAR_FITIOT_STATUS':
      return { ...state, status: null };
    default:
      return state;
  }
};

export default fitiot;
