/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * 
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 * Description: SVG-based time series graph component using D3 and react-native-svg.
 */

import React from "react";
import { Dimensions, View, Text } from "react-native";
import { Svg, G, Path, Line, Text as SvgText, Circle, Rect } from "react-native-svg";
import { scaleTime, scaleLinear } from "d3-scale";
import { line, curveCatmullRom } from "d3-shape";
import COLORS from '../../theme/colors';

const { width } = Dimensions.get("window");
const MARGIN = { top: 20, right: 15, bottom: 30, left: 45 };
const SVG_WIDTH = width - 32;
const SVG_HEIGHT = 200;
const GRAPH_WIDTH = SVG_WIDTH - MARGIN.left - MARGIN.right;
const GRAPH_HEIGHT = SVG_HEIGHT - MARGIN.top - MARGIN.bottom;
const AXIS_COLOR = "#666";

const GraphSvg = React.memo(({ values, timestamps, unit }) => {
  if (!values || values.length < 2) {
    return (
      <View style={{
        width: SVG_WIDTH,
        height: SVG_HEIGHT,
        backgroundColor: "#fff",
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        justifyContent: "center",
        alignItems: "center"
      }}>
        <Text style={{ color: "#64748b", fontSize: 14 }}>
          {values?.length === 1 ? "Collecting more data..." : "Waiting for data..."}
        </Text>
      </View>
    );
  }

  try {
    const pts = values
      .map((y,i) => ({ x: new Date(timestamps[i]), y }))
      .filter(p => !isNaN(p.y));

    if (pts.length < 2) throw new Error("Not enough valid points");

    pts.sort((a,b)=>a.x - b.x);

    const xScale = scaleTime()
      .domain([pts[0].x, pts[pts.length-1].x])
      .range([0, GRAPH_WIDTH]);

    const ys = pts.map(p=>p.y);
    const ymin = Math.min(...ys), ymax = Math.max(...ys);
    const pad = Math.max((ymax - ymin)*0.1, 0.1);

    const yScale = scaleLinear()
      .domain([ymin - pad, ymax + pad])
      .range([GRAPH_HEIGHT, 0]);

    const lineGen = line()
      .x(d=>xScale(d.x))
      .y(d=>yScale(d.y))
      .curve(curveCatmullRom.alpha(0.5));

    const path = lineGen(pts);

    const xTicks = xScale.ticks(3);
    const yTicks = yScale.ticks(5);

    const max = Math.max(...ys), min = Math.min(...ys);
    const maxP = pts[ys.indexOf(max)], minP = pts[ys.indexOf(min)];

    return (
      <Svg width={SVG_WIDTH} height={SVG_HEIGHT} style={{ alignSelf: "center" }}>
        <Rect
          x={MARGIN.left}
          y={MARGIN.top}
          width={GRAPH_WIDTH}
          height={GRAPH_HEIGHT}
          fill="#fff"
          stroke="#e5e7eb"
          rx={4}
        />
        <G x={MARGIN.left} y={MARGIN.top}>
          {yTicks.map((t,i)=>(
            <Line
              key={i}
              x1={0}
              y1={yScale(t)}
              x2={GRAPH_WIDTH}
              y2={yScale(t)}
              stroke="#e5e7eb"
              strokeWidth={1}
              strokeDasharray="2,2"
            />
          ))}
          <Path
            d={path}
            stroke={COLORS.fortissBlue}
            fill="none"
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Circle
            cx={xScale(maxP.x)}
            cy={yScale(maxP.y)}
            r={4}
            fill="#fff"
            stroke={COLORS.red}
            strokeWidth={2}
          />
          <Circle
            cx={xScale(minP.x)}
            cy={yScale(minP.y)}
            r={4}
            fill="#fff"
            stroke={COLORS.green}
            strokeWidth={2}
          />
          <SvgText
            x={GRAPH_WIDTH}
            y={-5}
            fontSize={12}
            fill={AXIS_COLOR}
            textAnchor="end"
          >
            {unit}
          </SvgText>
          <Line
            x1={0}
            y1={GRAPH_HEIGHT}
            x2={GRAPH_WIDTH}
            y2={GRAPH_HEIGHT}
            stroke={AXIS_COLOR}
          />
          {xTicks.map((d,i)=>(
            <G key={i}>
              <Line
                x1={xScale(d)}
                y1={GRAPH_HEIGHT}
                x2={xScale(d)}
                y2={GRAPH_HEIGHT+5}
                stroke={AXIS_COLOR}
              />
              <SvgText
                x={xScale(d)}
                y={GRAPH_HEIGHT+18}
                fontSize={10}
                fill={AXIS_COLOR}
                textAnchor="middle"
              >
                {`${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`}
              </SvgText>
            </G>
          ))}
          <Line x1={0} y1={0} x2={0} y2={GRAPH_HEIGHT} stroke={AXIS_COLOR} />
          {yTicks.map((v,i)=>(
            <G key={i}>
              <Line x1={-5} y1={yScale(v)} x2={0} y2={yScale(v)} stroke={AXIS_COLOR}/>
              <SvgText
                x={-8}
                y={yScale(v)+4}
                fontSize={10}
                fill={AXIS_COLOR}
                textAnchor="end"
              >
                {v.toFixed(1)}
              </SvgText>
            </G>
          ))}
        </G>
      </Svg>
    );
  } catch (e) {
    console.error("GraphSvg render error:", e);
    return (
      <View style={{
        width: SVG_WIDTH,
        height: SVG_HEIGHT,
        backgroundColor: "#fff",
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        justifyContent: "center",
        alignItems: "center"
      }}>
        <Text style={{ color: "#dc2626", fontWeight: "bold" }}>Error plotting graph</Text>
      </View>
    );
  }
});

export default GraphSvg;
