$(function(){

  /* ===*/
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
          data:['2024年MW','2025年MW','增幅'],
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
              data: ['APAC','EU','LAC','MENA','NA','RMA','原材料(柜)','设备(柜)','组件合计'],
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
              interval: 5000,
              max:25000,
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
              min: -150,
              max: 200,
              interval: 50,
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
              name:'2024年MW',
              type:'bar',
              data:[4266, 10293, 2792, 1465, 2846, 35, 10332, 0, 21697],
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
              name:'2025年MW',
              type:'bar',
              data:[4355, 9419, 1195, 3736, 250, 29, 7646, 0, 18983],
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
              data:[2, -8, -57, 155, -91, -18, -26, 0, -13]
          }
      ]
  };
  kanban5.setOption(option);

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
              var num = oa[0].value + oa[1].value + oa[2].value + oa[3].value+oa[4].value+oa[5].value;
              for(var i = 0; i < option.series[0].data.length; i++){
                  if(name==oa[i].name){
                      return name +  ' '+oa[i].value;
                  }
              }
          },
          data: ['上海','宁波','南京','太仓','常州','林查班','其他']
      },
      series : [
          {
              name: 'FK',
              type: 'pie',
              radius : '45%',
              color:['#27c2c1','#9ccb63','#fcd85a','#60c1de','#0084c8','#d8514b'],
              center: ['30%', '50%'],
              data:[
                {value:11090.94, name:'上海'},
                {value:2424.23, name:'宁波'},
                {value:903.82, name:'南京'},
                {value:672.72, name:'太仓'},
                {value:250.31, name:'常州'},
                {value:246.69, name:'林查班'},
                // {value:194.95575, name:'乍浦'},
                // {value:189.601515, name:'连云港'},
                {value:500, name:'其他'}
              ],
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
              var num = oa[0].value + oa[1].value + oa[2].value + oa[3].value+oa[4].value+oa[5].value;
              for(var i = 0; i < option.series[0].data.length; i++){
                  if(name==oa[i].name){
                      return name +  ' '+oa[i].value;
                  }
              }
          },
          // data: ['上海','宁波','南京','太仓','常州','林查班','乍浦','连云港']
          data: ['MSK','MSC','COSCO','EMC','CMA','HPL','其他']
      },
      series : [
          {
              name: 'FK',
              type: 'pie',
              radius : '45%',
              color:['#27c2c1','#9ccb63','#fcd85a','#60c1de','#0084c8','#d8514b'],
              center: ['30%', '50%'],
              data:[
                // {value:11090.94058, name:'上海'},
                // {value:2424.229445, name:'宁波'},
                // {value:903.823645, name:'南京'},
                // {value:672.724465, name:'太仓'},
                // {value:250.311965, name:'常州'},
                // {value:246.694175, name:'林查班'},
                // {value:194.95575, name:'乍浦'},
                // {value:189.601515, name:'123'},
                {value:1820, name:'MSK'},
                {value:1494, name:'MSC'},
                {value:946, name:'COSCO'},
                {value:780, name:'EMC'},
                {value:780, name:'CMA'},
                {value:788, name:'HPL'},
                {value:500, name:'其他'}
              ],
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
              data: ['约价','指代FOB','招标','询价','其他'],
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
              name: 'MW',
              nameTextStyle:{
                  color:'#fff'
              },
              interval: 2000,
              max:15000,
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
              name:'MW',
              type:'bar',
              data:[12403.68, 2085.69, 1480.35, 793.12, 0],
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
              data:[74, 12, 9, 5, 0]
          }
      ]
  };
  kanban6.setOption(option);

  /* 比例变化*/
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
              data: ['提箱费','落箱费','异地调箱费','预进费','压夜费用','其他'],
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
              name: '金额',
              nameTextStyle:{
                  color:'#fff'
              },
              interval: 50000,
              max:300000,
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
              max: 20,
              interval: 5,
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
              name:'金额',
              type:'bar',
              data:[258770.2, 158952, 74550, 48606, 10974.4, 1000],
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
              data:[17, 10, 5, 3, 1, 0]
          }
      ]
  };
  kanban7.setOption(option);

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
              data: ['德威空重','东南物流','海舜','恒隆物流','嘉里大通','其他'],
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
              name: 'RMB',
              nameTextStyle:{
                  color:'#fff'
              },
              interval: 20000,
              max:150000,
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
              name:'RMB',
              type:'bar',
              data:[78337, 28993, 110662, 293.6, 2752, 10000],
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
              data:[21, 11, 30, 1, 3, 5]
          }
      ]
  };
  kanban8.setOption(option);
})
