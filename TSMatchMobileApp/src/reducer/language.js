import {GET_USER_LOCALE} from '../action/language'
import Messages from '../constant/string/Messages'

// default language is English
const defaultLang = 'en'
const initialState = {
    code: defaultLang,
    messages: Messages[defaultLang]
}

// get messages according to user's language
const language = (state = initialState, action) => {
    switch (action.type) {
        case GET_USER_LOCALE:
            return {code: action.code, messages: Messages[action.code]}
        default:
            return {code: state.code, messages: state.messages}
    }
}

export default language
