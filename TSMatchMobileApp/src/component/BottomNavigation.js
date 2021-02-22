import React from 'react';
import {View, Text, Image, TouchableOpacity} from 'react-native';
import {connect} from 'react-redux';
import EStyleSheet from 'react-native-extended-stylesheet';
import FontAwesome from "react-native-vector-icons/FontAwesome";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import AntDesign from "react-native-vector-icons/AntDesign";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";

/**
 * Bottom navigation component
 */
class BottomNavigation extends React.Component {
    constructor(props) {
        super(props);
        this.state = {};
    }

    componentDidMount() {
    }

    render() {
        return (
            <View style={this.props.style}>
                <View style={styles.bottomNavigation}>
                    <View style={styles.navigationItem}>
                        <TouchableOpacity onPress={() => this.props.navigation.navigate('Home')}>
                            <FontAwesome name="home" size={50}/>
                        </TouchableOpacity>
                        <Text>
                            {this.props.messages.home}
                        </Text>
                    </View>
                    <View style={styles.navigationItem}>
                        <TouchableOpacity onPress={() => this.props.navigation.navigate('Discover')}>
                            <MaterialCommunityIcons name="telescope" size={50}/>
                        </TouchableOpacity>
                        <Text>
                            {this.props.messages.discover}
                        </Text>
                    </View>
                    <View style={styles.navigationItem}>
                        <TouchableOpacity onPress={() => this.props.navigation.navigate('Describe')}>
                            <MaterialIcons name="article" size={50}/>
                        </TouchableOpacity>
                        <Text>
                            {this.props.messages.describe}
                        </Text>
                    </View>
                    <View style={styles.navigationItem}>
                        <TouchableOpacity onPress={() => this.props.navigation.navigate('Updates')}>
                            <AntDesign name="linechart" size={50}/>
                        </TouchableOpacity>
                        <Text>
                            {this.props.messages.getUpdates}
                        </Text>
                    </View>
                </View>
            </View>
        );
    }
}

// CSS styles
let styles = EStyleSheet.create({
    bottomNavigation: {
        borderTopColor: 'black',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        borderTopWidth: 1
    },
    navigationItem: {
        marginHorizontal: "20rem",
        marginVertical: "10rem",
        flexDirection: 'column',
        justifyContent: "center",
        alignItems: "center"
    }
});

// map states to redux props
const mapStateToProps = (state) => ({
    messages: state.language.messages,
});

const mapDispatchToProps = {};

// connect to react redux redux
export default connect(mapStateToProps, mapDispatchToProps)(BottomNavigation);
