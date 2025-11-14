$(function(){

  console.log('============loading==================')
  $.ajax({
    type: "GET",
    url: "/handler/app/getTbuOverseaKanbanData",
    success: function(data){
      var status = data.status;
      var msg = data.msg;
      console.log('msg======',msg)
      if (status == '0' || status == 0) {
        var data1 = data.data1;
        var data2 = data.data2;
        var data3 = data.data3;
        var data4 = data.data4;
        var data4Max = data.data4Max;
        var data4seg = data.data4seg;

        var data5XarrList1 = data.data5XarrList1;
        var data5XarrList2 = data.data5XarrList2;
        var data5YarrList1 = data.data5YarrList1;
        var data5Max1 = data.data5Max1;
        var data5Max2 = data.data5Max2;
        var data5Min2 = data.data5Min2;
        var data5seg1 = data.data5seg1;
        var data5seg2 = data.data5seg2;
        var date5MwStr1 = data.date5MwStr1;
        var date5MwStr2 = data.date5MwStr2;

        var data6 = data.data6;
        var data6Max = data.data6Max;
        var data6seg = data.data6seg;

        var data7Rmb = data.data7Rmb;
        var data7Max1 = data.data7Max1;
        var data7Max2 = data.data7Max2;
        var data7seg1 = data.data7seg1;
        var data7seg2 = data.data7seg2;

        var data8Rmb = data.data8Rmb;
        var data8Max1 = data.data8Max1;
        var data8Max2 = data.data8Max2;
        var data8seg1 = data.data8seg1;
        var data8seg2 = data.data8seg2;

        echarts_2(data2);
        echarts_3(data3);
        echarts_4(data4,data4Max,data4seg);
        echarts_5(data5XarrList1, data5XarrList2, data5YarrList1, data5Max1, data5Max2, data5Min2, data5seg1, data5seg2, date5MwStr1, date5MwStr2);
        echarts_6(data6,data6Max,data6seg);
        echarts_7(data7Rmb,data7Max1,data7Max2,data7seg1,data7seg2);
        echarts_8(data8Rmb,data8Max1,data8Max2,data8seg1,data8seg2);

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
      yArr.push({value:data.countt, name:data.city});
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
      xArr.push(data.code);
      yArr.push({value:data.countt, name:data.code});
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

  function echarts_4(data4,data4Max,data4seg) {
    // console.log('data4======',data4);
    // console.log('data4Max======',data4Max);
    // console.log('data4seg======',data4seg);
    var xArr = [];
    var yArr1 = [];
    var yArr2 = [];
    data4.forEach(function(data) {
      xArr.push(data.yearWeek);
      yArr1.push(data.countt);
    })
    // console.log('xArr===kanban4===',xArr);
    // console.log('yArr1===kanban4===',yArr1);
    // console.log('yArr2===kanban4===',yArr2);
    /* 比例变化*/
    var kanban4 = echarts.init(document.getElementById('kanban4'));
    option = {
        tooltip: {
            trigger: 'axis',
            formatter: '{b}</br>{a}: {c}'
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
                name: '柜量',
                nameTextStyle:{
                    color:'#fff'
                },
                interval: data4seg,
                max:data4Max,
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
            }
        ],
        color:"yellow",
        series: [
            {
                name:'柜量',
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
            }
        ]
    };
    kanban4.setOption(option);
  }

  function echarts_5(data5XarrList1, data5XarrList2, data5YarrList1, data5Max1, data5Max2, data5Min2, data5seg1, data5seg2, date5MwStr1, date5MwStr2) {
    var xArr1 = [];
    var xArr2 = [];
    var yArr = [];
    data5XarrList1.forEach(function(data) {
      xArr1.push(data);
    })
    data5XarrList2.forEach(function(data) {
      xArr2.push(data);
    })
    data5YarrList1.forEach(function(data) {
      yArr.push(data);
    })

    var kanban5 = echarts.init(document.getElementById('kanban5'));
    option = {
      tooltip: {
        trigger: 'axis',
        formatter: '{b}</br>{a}: {c}</br>{a1}: {c1}</br>{a2}: {c2}'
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
        data:[date5MwStr1,date5MwStr2,'增幅'],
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
          data: ['EU','LAC','MENA','APAC','CHN'],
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
          min: data5Min2,
          max: data5Max2,
          interval: data5seg2,
          type: 'value',
          name: '百分比%',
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
          name:date5MwStr2,
          type:'bar',
          data:xArr2,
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
          name:date5MwStr1,
          type:'bar',
          data:xArr1,
          barWidth: 15,
          barGap: 0, // 柱图间距
          itemStyle: {
            normal: {
              color: '#ED7D31'},
              label: {
                show: true,
                position: 'top',
                formatter: '{c}'
              }
            }
          },
          {
            name:'增幅',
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
            data:yArr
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
      xArr.push(data.label);
      yArr1.push(data.countt);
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
                name: '柜量',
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
                name:'柜量',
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

  function echarts_8(data8Rmb,data8Max1,data8Max2,data8seg1,data8seg2) {
    var xArr = [];
    var yArr1 = [];
    var yArr2 = [];
    data8Rmb.forEach(function(data) {
      xArr.push(data.carrier);
      yArr1.push(data.cost);
      yArr2.push(data.proportion);
    })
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
          name: 'RMB(万)',
          nameTextStyle:{
            color:'#fff'
          },
          interval: data8seg1,
          max:data8Max1,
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
          max: data8Max2,
          interval: data8seg2,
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
    kanban8.setOption(option);
  }
})
