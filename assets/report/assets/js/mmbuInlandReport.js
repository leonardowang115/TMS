$(function(){

  console.log('============loading==================')
  $.ajax({
    type: "GET",
    url: "/handler/app/getMmbuInladKanbanData",
    success: function(data){
      var status = data.status;
      var msg = data.msg;
      console.log('msg======',msg)
      if (status == '0' || status == 0) {
        var data1 = data.data1;
        var data2 = data.data2;
        var data3 = data.data3;

        var data4Series1 = data.data4Series1;
        var data4Series2 = data.data4Series2;

        var data5List = data.data5List;
        var data5Max1 = data.data5Max1;
        var data5Max2 = data.data5Max2;
        var data5seg1 = data.data5seg1;
        var data5seg2 = data.data5seg2;

        var data6 = data.data6;
        var data6Max = data.data6Max;
        var data6seg = data.data6seg;

        var data7Rmb = data.data7Rmb;
        var data7Max1 = data.data7Max1;
        var data7Max2 = data.data7Max2;
        var data7seg1 = data.data7seg1;
        var data7seg2 = data.data7seg2;

        var data8 = data.data8;
        var data8Max = data.data8Max;
        var data8seg = data.data8seg;

        echarts_2(data2);
        echarts_3(data3);
        echarts_5(data5List,data5Max1,data5Max2,data5seg1,data5seg2);
        echarts_6(data6,data6Max,data6seg);
        echarts_7(data7Rmb,data7Max1,data7Max2,data7seg1,data7seg2);
        echarts_8(data8,data8Max,data8seg);

        //中间标题区域赋值
        console.log('data1======',data1)
        document.getElementById("yearCount").innerHTML = data1.yearCount;
        document.getElementById("monthNow").innerHTML = data1.monthNow;
        document.getElementById("monthCount").innerHTML = data1.monthCount;
        // document.getElementById("str1").innerHTML = data3.customer_carrier;
        // document.getElementById("str2").innerHTML = (data3.total_weight/10000).toFixed(2);
        // document.getElementById("str3").innerHTML = (data3.total_reality_weight/10000).toFixed(2);
        // document.getElementById("str4").innerHTML = (data3.total_sign_weight/10000).toFixed(2);
        //
        // document.getElementById("str5").innerHTML = data3.today_reality_weight;
        // document.getElementById("str6").innerHTML = data3.today_load_weight;
        // document.getElementById("str7").innerHTML = data3.today_sign_weight;

        echart_map(data4Series1, data4Series2);
      }else {
        console.error('error', msg);
        alert(msg);
      }
    }
  })


  function echarts_2(data2) {
    // console.log('data2======',data2);
    var xArr = [];
    var yArr = [];
    data2.forEach(function(data) {
      xArr.push(data.city);
      yArr.push({value:data.count, name:data.city});
    })
    // console.log('xArr===kanban2===',xArr);
    // console.log('yArr===kanban2===',yArr);

    var kanban2 = echarts.init(document.getElementById('kanban2'));
    option = {
        tooltip : {
            trigger: 'item',
            formatter: "{a} <br/>{b} : {c} ({d}%)"
        },
        legend: {
            orient: 'vertical',
            right: '0',
            y:'middle',
            textStyle:{
                color:"#fff"
            },

            formatter:function(name){
              var oa = option.series[0].data;
              // console.log('option.series[0]======',option.series[0]);
              // console.log('oa======',oa);
              var num = 0;
              for(var i = 0; i < option.series[0].data.length; i++){
                num = num + oa[i].value
                if(name==oa[i].name){
                    return name +  ' '+oa[i].value;
                }
              }
            },
            data: xArr
        },
        series : [
            {
                name: 'MW',
                type: 'pie',
                radius : '45%',
                color:['#27c2c1','#9ccb63','#fcd85a','#60c1de','#0084c8','#d8514b'],
                center: ['30%', '50%'],
                data:yArr,
                // [
                //   {value:11090.94, name:'上海'},
                //   {value:2424.23, name:'宁波'},
                //   {value:903.82, name:'南京'},
                //   {value:672.72, name:'太仓'},
                //   {value:250.31, name:'常州'},
                //   {value:246.69, name:'林查班'},
                //   // {value:194.95575, name:'乍浦'},
                //   // {value:189.601515, name:'连云港'},
                //   {value:500, name:'其他'}
                // ]
                itemStyle: {
                    emphasis: {
                        shadowBlur: 10,
                        shadowOffsetX: 0,
                        shadowColor: 'rgba(0, 0, 0, 0.5)'
                    }
                },
                itemStyle: {
                    normal: {
                        label:{
                            show: true,
                            position:'outside',
                            formatter: '{b}'
                        }
                    },
                    labelLine :{show:true}
                }
            }
        ]
    };
    kanban2.setOption(option);
  }

  function echarts_3(data3) {
    // console.log('data3======',data3);
    var xArr = [];
    var yArr = [];
    data3.forEach(function(data) {
      xArr.push(data.carrier);
      yArr.push({value:data.count, name:data.carrier});
    })
    // console.log('xArr===kanban3===',xArr);
    // console.log('yArr===kanban3===',yArr);

    var kanban3 = echarts.init(document.getElementById('kanban3'));
    option = {
        tooltip : {
            trigger: 'item',
            formatter: "{a} <br/>{b} : {c} ({d}%)"
        },
        legend: {
            orient: 'vertical',
            right: '0',
            y:'middle',
            textStyle:{
                color:"#fff"
            },

            formatter:function(name){
              var oa = option.series[0].data;
              var num = 0;
              for(var i = 0; i < option.series[0].data.length; i++){
                num = num + oa[i].value
                if(name==oa[i].name){
                    return name +  ' '+oa[i].value;
                }
              }
            },
            // data: ['上海','宁波','南京','太仓','常州','林查班','乍浦','连云港']
            data: xArr
        },
        series : [
            {
                name: '柜量',
                type: 'pie',
                radius : '45%',
                color:['#27c2c1','#9ccb63','#fcd85a','#60c1de','#0084c8','#d8514b'],
                center: ['30%', '50%'],
                data:yArr,
                itemStyle: {
                    emphasis: {
                        shadowBlur: 10,
                        shadowOffsetX: 0,
                        shadowColor: 'rgba(0, 0, 0, 0.5)'
                    }
                },
                itemStyle: {
                    normal: {
                        label:{
                            show: true,
                            position:'outside',
                            formatter: '{b}'
                        }
                    },
                    labelLine :{show:true}
                }
            }
        ]
    };
    kanban3.setOption(option);
  }

  function echarts_5(data5List,data5Max1,data5Max2,data5seg1,data5seg2) {
    var xArr = [];
    var yArr1 = [];
    var yArr2 = [];
    data5List.forEach(function(data) {
      xArr.push(data.month);
      yArr1.push(data.count);
      yArr2.push(data.cost_sum);
    })

    var kanban5 = echarts.init(document.getElementById('kanban5'));
    option = {
      tooltip: {
        trigger: 'axis',
        formatter: '{b}</br>{a}: {c}</br>{a1}: {c1}'
      },
      toolbox: {
        show:false,
        feature: {
          dataView: {show: true, readOnly: false},
          magicType: {show: true, type: ['line', 'bar']},
          restore: {show: true},
          saveAsImage: {show: true}
        }
      },
      legend: {
        data:['车次','运费(万)'],
        right:"15%",
        textStyle:{
          color:'#fff'
        }
      },
      grid:{
        top:'18%',
        right:'5%',
        bottom:'8%',
        left:'5%',
        containLabel: true
      },
      xAxis: [
        {
          type: 'category',
          data: xArr,
          splitLine:{
            show:false,
            lineStyle:{
              color: '#3c4452'
            }
          },
          axisTick: {
            show: false
          },
          axisLabel:{
            textStyle:{
              color:"#fff",
              fontWeight:400,
              fontSize:18
            },
            lineStyle:{
              color: '#519cff'
            },
            alignWithLabel: true,
            interval:0,
          }
        }
      ],
      yAxis: [
        {
          type: 'value',
          name: '车次',
          nameTextStyle:{
            color:'#fff'
          },
          interval: data5seg1,
          max:data5Max1,
          min: 0,
          splitLine:{
            show:true,
            lineStyle:{
              color: '#23303f'
            }
          },
          axisLine: {
            show:false,
            lineStyle: {
              color: '#115372'
            }
          },
          axisTick: {
            show: false
          },
          axisLabel:{
            textStyle:{
              color:"#fff"
            },
            alignWithLabel: true,
            interval:0

          }
        },
        {
          min: 0,
          max: data5Max2,
          interval: data5seg2,
          type: 'value',
          name: '运费(万)',
          nameTextStyle:{
            color:'#fff'
          },
          splitLine:{
            show:true,
            lineStyle:{
              color: '#23303f'
            }
          },
          axisLine: {
            show:false,
            lineStyle: {
              color: '#115372'
            }
          },
          axisTick: {
            show: false
          },
          axisLabel:{
            textStyle:{
              color:"#fff"
            },
            alignWithLabel: true,
            interval:0

          }
        }
      ],
      color:"yellow",
      series: [
        {
          name:'车次',
          type:'bar',
          data:yArr1,
          barWidth: 15,
          barGap: 0, // 柱图间距
          itemStyle: {
            normal: {
              color: '#5B9BD5'
            },label: {
              show: true,
              position: 'top',
              formatter: '{c}'
            }
          }
        },
          {
            name:'运费(万)',
            type:'line',
            itemStyle: {
              normal: {
                color: '#F90',
                label: {
                  show: true,
                  position: 'top',
                  textStyle: {
                    color: '#CCC',
                    fontSize:12
                  }
                }
              },
              emphasis: {
                color: '#FF0'
              }
            },
            yAxisIndex: 1,
            lineStyle: {
              normal: {
                color:'#c39705'
              }
            },
            data:yArr2
          }
        ]
      };
      kanban5.setOption(option);
  }

  function echarts_6(data6,data6Max,data6seg) {
    // console.log('data6======',data6);
    // console.log('data6Max======',data6Max);
    // console.log('data6seg======',data6seg);
    var xArr = [];
    var yArr1 = [];
    var yArr2 = [];
    data6.forEach(function(data) {
      xArr.push(data.month);
      yArr1.push(data.count);
      yArr2.push(data.proportion);
    })
    // console.log('xArr===kanban6===',xArr);
    // console.log('yArr1===kanban6===',yArr1);
    // console.log('yArr2===kanban6===',yArr2);
    /* 比例变化*/
    var kanban6 = echarts.init(document.getElementById('kanban6'));
    option = {
        tooltip: {
            trigger: 'axis',
            formatter: '{b}</br>{a}: {c}</br>{a1}: {c1}'
        },
        toolbox: {
            show:false,
            feature: {
                dataView: {show: true, readOnly: false},
                magicType: {show: true, type: ['line', 'bar']},
                restore: {show: true},
                saveAsImage: {show: true}
            }
        },
        legend: {
            data:['',''],
            show:false
        },
        grid:{
            top:'18%',
            right:'5%',
            bottom:'8%',
            left:'5%',
            containLabel: true
        },
        xAxis: [
            {
                type: 'category',
                data: xArr,
                splitLine:{
                    show:false,
                    lineStyle:{
                        color: '#3c4452'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    lineStyle:{
                        color: '#519cff'
                    },
                    alignWithLabel: true,
                    interval:0,
                    rotate: 45
                }
            }
        ],
        yAxis: [
            {
                type: 'value',
                name: '车次',
                nameTextStyle:{
                    color:'#fff'
                },
                interval: data6seg,
                max:data6Max,
                min: 0,
                splitLine:{
                    show:true,
                    lineStyle:{
                        color: '#23303f'
                    }
                },
                axisLine: {
                    show:false,
                    lineStyle: {
                        color: '#115372'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    alignWithLabel: true,
                    interval:0

                }
            },
            {
                min: 0,
                max: 100,
                interval: 20,
                type: 'value',
                name: '占比%',
                nameTextStyle:{
                    color:'#fff'
                },
                splitLine:{
                    show:true,
                    lineStyle:{
                        color: '#23303f'
                    }
                },
                axisLine: {
                    show:false,
                    lineStyle: {
                        color: '#115372'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    alignWithLabel: true,
                    interval:0

                }
            }
        ],
        color:"yellow",
        series: [
            {
                name:'车次',
                type:'bar',
                data:yArr1,
                boundaryGap: '45%',
                barWidth:'40%',

                itemStyle: {
                    normal: {
                        color: function(params) {
                            var colorList = [
                                '#6bc0fb','#7fec9d','#fedd8b','#ffa597','#84e4dd'
                            ];
                            return colorList[params.dataIndex]
                        },label: {
                            show: true,
                            position: 'top',
                            formatter: '{c}'
                        }
                    }
                }
            },

            {
                name:'占比',
                type:'line',
                yAxisIndex: 1,
                lineStyle: {
                    normal: {
                        color:'#c39705'
                    }
                },
                data:yArr2
            }
        ]
    };
    kanban6.setOption(option);
  }

  function echarts_7(data7Rmb,data7Max1,data7Max2,data7seg1,data7seg2) {
    var xArr = [];
    var yArr1 = [];
    var yArr2 = [];
    data7Rmb.forEach(function(data) {
      xArr.push(data.rate_item);
      yArr1.push(data.cost);
      yArr2.push(data.proportion);
    })
    var kanban7 = echarts.init(document.getElementById('kanban7'));
    option = {
        tooltip: {
            trigger: 'axis',
            formatter: '{b}</br>{a}: {c}</br>{a1}: {c1}'
        },
        toolbox: {
            show:false,
            feature: {
                dataView: {show: true, readOnly: false},
                magicType: {show: true, type: ['line', 'bar']},
                restore: {show: true},
                saveAsImage: {show: true}
            }
        },
        legend: {
            data:['',''],
            show:false
        },
        grid:{
            top:'18%',
            right:'5%',
            bottom:'8%',
            left:'5%',
            containLabel: true
        },
        xAxis: [
            {
                type: 'category',
                data: xArr,
                splitLine:{
                    show:false,
                    lineStyle:{
                        color: '#3c4452'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    lineStyle:{
                        color: '#519cff'
                    },
                    alignWithLabel: true,
                    interval:0,
                    rotate: 45
                }
            }
        ],
        yAxis: [
            {
                type: 'value',
                name: 'RMB(万)',
                nameTextStyle:{
                    color:'#fff'
                },
                interval: data7seg1,
                max:data7Max1,
                min: 0,
                splitLine:{
                    show:true,
                    lineStyle:{
                        color: '#23303f'
                    }
                },
                axisLine: {
                    show:false,
                    lineStyle: {
                        color: '#115372'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    alignWithLabel: true,
                    interval:0

                }
            },
            {
                min: 0,
                max: data7Max2,
                interval: data7seg2,
                type: 'value',
                name: '占比%',
                nameTextStyle:{
                    color:'#fff'
                },
                splitLine:{
                    show:true,
                    lineStyle:{
                        color: '#23303f'
                    }
                },
                axisLine: {
                    show:false,
                    lineStyle: {
                        color: '#115372'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    alignWithLabel: true,
                    interval:0

                }
            }
        ],
        color:"yellow",
        series: [
            {
                name:'RMB',
                type:'bar',
                data:yArr1,
                boundaryGap: '45%',
                barWidth:'40%',

                itemStyle: {
                    normal: {
                        color: function(params) {
                            var colorList = [
                                '#6bc0fb','#7fec9d','#fedd8b','#ffa597','#84e4dd'
                            ];
                            return colorList[params.dataIndex]
                        },label: {
                            show: true,
                            position: 'top',
                            formatter: '{c}'
                        }
                    }
                }
            },

            {
                name:'占比',
                type:'line',
                yAxisIndex: 1,
                lineStyle: {
                    normal: {
                        color:'#c39705'
                    }
                },
                data:yArr2
            }
        ]
    };
    kanban7.setOption(option);
  }

  function echarts_8(data8,data8Max,data8seg) {
    // console.log('data8======',data8);
    // console.log('data8Max======',data8Max);
    // console.log('data8seg======',data8seg);
    var xArr = [];
    var yArr1 = [];
    var yArr2 = [];
    data8.forEach(function(data) {
      xArr.push(data.month);
      yArr1.push(data.count);
      yArr2.push(data.proportion);
    })
    // console.log('xArr===kanban6===',xArr);
    // console.log('yArr1===kanban6===',yArr1);
    // console.log('yArr2===kanban6===',yArr2);
    /* 比例变化*/
    var kanban8 = echarts.init(document.getElementById('kanban8'));
    option = {
        tooltip: {
            trigger: 'axis',
            formatter: '{b}</br>{a}: {c}</br>{a1}: {c1}'
        },
        toolbox: {
            show:false,
            feature: {
                dataView: {show: true, readOnly: false},
                magicType: {show: true, type: ['line', 'bar']},
                restore: {show: true},
                saveAsImage: {show: true}
            }
        },
        legend: {
            data:['',''],
            show:false
        },
        grid:{
            top:'18%',
            right:'5%',
            bottom:'8%',
            left:'5%',
            containLabel: true
        },
        xAxis: [
            {
                type: 'category',
                data: xArr,
                splitLine:{
                    show:false,
                    lineStyle:{
                        color: '#3c4452'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    lineStyle:{
                        color: '#519cff'
                    },
                    alignWithLabel: true,
                    interval:0,
                    rotate: 45
                }
            }
        ],
        yAxis: [
            {
                type: 'value',
                name: '车次',
                nameTextStyle:{
                    color:'#fff'
                },
                interval: data8seg,
                max:data8Max,
                min: 0,
                splitLine:{
                    show:true,
                    lineStyle:{
                        color: '#23303f'
                    }
                },
                axisLine: {
                    show:false,
                    lineStyle: {
                        color: '#115372'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    alignWithLabel: true,
                    interval:0

                }
            },
            {
                min: 0,
                max: 100,
                interval: 20,
                type: 'value',
                name: '占比%',
                nameTextStyle:{
                    color:'#fff'
                },
                splitLine:{
                    show:true,
                    lineStyle:{
                        color: '#23303f'
                    }
                },
                axisLine: {
                    show:false,
                    lineStyle: {
                        color: '#115372'
                    }
                },
                axisTick: {
                    show: false
                },
                axisLabel:{
                    textStyle:{
                        color:"#fff"
                    },
                    alignWithLabel: true,
                    interval:0

                }
            }
        ],
        color:"yellow",
        series: [
            {
                name:'车次',
                type:'bar',
                data:yArr1,
                boundaryGap: '45%',
                barWidth:'40%',

                itemStyle: {
                    normal: {
                        color: function(params) {
                            var colorList = [
                                '#6bc0fb','#7fec9d','#fedd8b','#ffa597','#84e4dd'
                            ];
                            return colorList[params.dataIndex]
                        },label: {
                            show: true,
                            position: 'top',
                            formatter: '{c}'
                        }
                    }
                }
            },

            {
                name:'占比',
                type:'line',
                yAxisIndex: 1,
                lineStyle: {
                    normal: {
                        color:'#c39705'
                    }
                },
                data:yArr2
            }
        ]
    };
    kanban8.setOption(option);
  }

  // echart_map中国地图
  function echart_map(data4Series1, data4Series2) {
    // 基于准备好的dom，初始化echarts实例
    var myChart = echarts.init(document.getElementById('chart_map'));

    var mapName = 'china'
    var data = []
    var toolTipData = [];

    /*获取地图数据*/
    myChart.showLoading();
    var mapFeatures = echarts.getMap(mapName).geoJson.features;
    myChart.hideLoading();

    var color = ['#c5f80e'];
    var series = [];
    [
        ['mapName', data4Series2]
    ].forEach(function (item, i) {
      // console.log('item[0]======',item[0]);
      console.log('item[1]======',item[1]);
      // console.log('i======',i);
      // console.log('color[i]======',color[i]);
        series.push({
            name: 'name1',
            type: 'lines',
            zlevel: 2,
            symbol: ['none', 'arrow'],
            symbolSize: 10,
            effect: {
                show: true,
                period: 6,
                trailLength: 0,
                symbol: 'arrow',
                symbolSize: 5
            },
            lineStyle: {
                normal: {
                    color: color[i],
                    width: 1,
                    opacity: 0.6,
                    curveness: 0.2
                }
            },
            data: data4Series1
        }, {
            name: 'name2',
            type: 'effectScatter',
            coordinateSystem: 'geo',
            zlevel: 2,
            rippleEffect: {
                brushType: 'stroke'
            },
            label: {
                normal: {
                    show: true,
                    position: 'right',
                    formatter: '{b}'
                }
            },
            symbolSize: function (val) {
              console.log('(val)======',(val));
              console.log('(val[2] / 8)======',(val[2] / 8));
              //控制地点圆点大小
              if ((val[2]/8) > 10) {
                return 10
              }else {
                return 5
              }
                // return val[2]/8;
            },
            itemStyle: {
                normal: {
                    color: color[i]
                }
            },
            data:data4Series2
        });
    });

    console.log('series======',series);
    option = {
        tooltip: {
            trigger: 'item',
            formatter:function(name){
              var oa = name.data;
              console.log('name======',name);
              console.log('name.data.value======',name.data.value);
              return name.data.name + '<br/>发货 : ' + name.data.value[3] + '<br/>收货 : ' + name.data.value[4]
            }
        },
        geo: {
            map: 'china',
            label: {
                emphasis: {
                    show: false
                }
            },
            roam: true,
            itemStyle: {
                normal: {
                    borderColor: 'rgba(147, 235, 248, 1)',
                    borderWidth: 1,
                    areaColor: {
                        type: 'radial',
                        x: 0.5,
                        y: 0.5,
                        r: 0.8,
                        colorStops: [{
                            offset: 0,
                            color: 'rgba(175,238,238, 0)' // 0% 处的颜色
                        }, {
                            offset: 1,
                            color: 'rgba(47,79,79, .1)' // 100% 处的颜色
                        }],
                        globalCoord: false // 缺省为 false
                    },
                    shadowColor: 'rgba(128, 217, 248, 1)',
                    // shadowColor: 'rgba(255, 255, 255, 1)',
                    shadowOffsetX: -2,
                    shadowOffsetY: 2,
                    shadowBlur: 10
                },
                emphasis: {
                    areaColor: '#389BB7',
                    borderWidth: 0
                }
            }
        },
        series: series
    };

    // 使用刚指定的配置项和数据显示图表。
    myChart.setOption(option);
    window.addEventListener("resize", function () {
        myChart.resize();
    });
  }
})
