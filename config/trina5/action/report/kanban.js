function logmsg(msg) {
    common.getLogger("**********kanban.js**********").info(msg);
}

//看板获取数据接口
httpHandlers.getCmbuOverseaKanbanData = function ($, httpRequest, httpResponse) {
  logmsg("=======getCmbuOverseaKanbanData=======开始========")
  var user = $.getUser().getTenant();
  var result = common.hashMap();

  try {
    //1、获取全年累计柜量及当月柜量信息
    var data1Sql1 = "select (case when orr.order_type like '%组件%' then '组件' else '原材料' end) as type,sum(orr.power) as power, count(1) as countt from tri_tm_order_release orr where to_char(orr.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and orr.order_type like '国际%' and orr.execute_bu = 'CMBU' group by (case when orr.order_type like '%组件%' then '组件' else '原材料' end)";
    var data1List1 = $.queryService.jdbcTemplate.queryForList(data1Sql1);
    var data1Sql2 = "select (case when orr.order_type like '%组件%' then '组件' else '原材料' end) as type,sum(orr.power) as power, count(1) as countt from tri_tm_order_release orr where to_char(orr.insert_date+1/3, 'yyyymm') = to_char(sysdate, 'yyyymm') and orr.order_type like '国际%' and orr.execute_bu = 'CMBU' group by (case when orr.order_type like '%组件%' then '组件' else '原材料' end)";
    var data1List2 = $.queryService.jdbcTemplate.queryForList(data1Sql2);
    var yearCount = 0;
    var yearComponentCount = '-';
    var yearComponentPower = '-';
    var yearMaterialsCount = '-';
    var yearDeviceCount = '-';
    for (var i = 0; i < data1List1.length; i++) {
      yearCount = yearCount + data1List1[i].countt;
      if (data1List1[i].type == '组件') {
        yearComponentCount = data1List1[i].countt;
        yearComponentPower = parseFloat(data1List1[i].power/1000000000).toFixed(2)+'GW';
      }else {
        yearMaterialsCount = data1List1[i].countt;
      }
    }
    if (yearCount == 0) {
      yearCount = '-'
    }

    var monthCount = 0;
    var monthNow = '当月柜量';
    var monthComponentCount = '-';
    var monthComponentPower = '-';
    var monthMaterialsCount = '-';
    var monthDeviceCount = '-';
    for (var i = 0; i < data1List2.length; i++) {
      monthCount = monthCount + data1List2[i].countt;
      if (data1List2[i].type == '组件') {
        monthComponentCount = data1List2[i].countt;
        monthComponentPower = parseFloat(data1List2[i].power/1000000000).toFixed(2)+'GW';
      }else {
        monthMaterialsCount = data1List2[i].countt;
      }
    }
    if (monthCount == 0) {
      monthCount = '-'
    }
    var dateNow = new Date();
    var monthNow = dateNow.getFullYear().toString()+'年'+(dateNow.getMonth()+1).toString()+'月柜量';

    var data1Map = common.hashMap();
    data1Map.put("yearCount", yearCount);
    data1Map.put("yearComponentCount", yearComponentCount);
    data1Map.put("yearComponentPower", yearComponentPower);
    data1Map.put("yearMaterialsCount", yearMaterialsCount);
    data1Map.put("yearDeviceCount", yearDeviceCount);
    data1Map.put("monthNow", monthNow);
    data1Map.put("monthCount", monthCount);
    data1Map.put("monthComponentCount", monthComponentCount);
    data1Map.put("monthComponentPower", monthComponentPower);
    data1Map.put("monthMaterialsCount", monthMaterialsCount);
    data1Map.put("monthDeviceCount", monthDeviceCount);
    result.put("data1", data1Map);

    //2、获取[当年度各港口发货MW]情况
    var data2Sql1 = "select * from (select loc.city,sum(t.power) as power from tri_tm_order_release t left join tri_md_location loc on loc.id = t.port_of_source_location_id where to_char(t.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and t.order_type like '国际%' and t.execute_bu = 'CMBU' group by loc.city) order by power desc";
    var data2List1 = $.queryService.jdbcTemplate.queryForList(data2Sql1);
    logmsg("=======data2List1========" + data2List1)
    var data2List = common.arrayList();
    var data2count = 6;
    var data2qita = 0;
    for (var i = 0; i < data2List1.length; i++) {
      if (!common.isNullOrEmpty(data2List1[i].city) && data2List1[i].city!='undefined' && data2count > 0) {
        var map = common.hashMap();
        map.put('city', data2List1[i].city)
        map.put('power', (parseFloat(data2List1[i].power/1000000).toFixed(2)))
        data2List.add(map);
      }else {
        data2qita = data2qita + (data2List1[i].power/1000000);
      }
      data2count--
    }
    var map = common.hashMap();
    map.put('city', '其他')
    map.put('power', (parseFloat(data2qita).toFixed(2)));
    data2List.add(map)
    result.put("data2", data2List);

    //3、获取[年度各船公司的发货柜量]情况
    var data3Sql1 = "select * from (select (case when party.code is not null then party.code else t.shipowner end) as code,count(1) as countt from tri_tm_order_release t left join tri_md_party party on party.id = t.shipowner_id where to_char(t.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and t.order_type like '国际%' and t.execute_bu = 'CMBU' group by (case when party.code is not null then party.code else t.shipowner end)) order by countt desc";
    var data3List1 = $.queryService.jdbcTemplate.queryForList(data3Sql1);
    logmsg("=======data3List1========" + data3List1)
    var data3List = common.arrayList();
    var data3count = 6;
    var data3qita = 0;
    for (var i = 0; i < data3List1.length; i++) {
      if (!common.isNullOrEmpty(data3List1[i].code) && data3List1[i].code!='undefined' && data3count > 0) {
        var map = common.hashMap();
        map.put('code', data3List1[i].code)
        map.put('countt', parseInt(data3List1[i].countt))
        data3List.add(map);
      }else {
        data3qita = data3qita + parseInt(data3List1[i].countt);
      }
      data3count--;
    }
    var map = common.hashMap();
    map.put('code', '其他')
    map.put('countt', parseInt(data3qita));
    data3List.add(map)
    result.put("data3", data3List);

    //4、地图-无数据
    //5、获取[本月发货量对比]环比数据

    //6、获取[当年度各招标方式发货MW和占比]
    var data6Sql1 = "select * from (select c1.label, sum(orr.power) as power, count(1) as countt from tri_tm_order_release orr left join tri_choice c1 on c1.value = orr.quotation_form and c1.category = 'quotation_form' where to_char(orr.insert_date + 1 / 3, 'yyyy') = to_char(sysdate, 'yyyy')  and orr.order_type like '国际%'  and orr.execute_bu = 'CMBU' group by c1.label) order by power desc"
    var data6List1 = $.queryService.jdbcTemplate.queryForList(data6Sql1);
    logmsg("=======data6List1========" + data6List1)
    var data6List = common.arrayList();
    var data6count = 5;
    var data6qita = 0;
    var data6sum = 0;
    for (var i = 0; i < data6List1.length; i++) {
      data6sum = data6sum + (data6List1[i].power/1000000);
      if (!common.isNullOrEmpty(data6List1[i].label) && data6List1[i].label!='undefined' && data6count > 0) {
        var map = common.hashMap();
        map.put("label", data6List1[i].label);
        map.put("power", (parseFloat(data6List1[i].power/1000000).toFixed(2)));
        map.put("proportion",0);
        data6List.add(map)
      }else {
        data6qita = data6qita + (data6List1[i].power/1000000);
      }
      data6count--;
    }
    var map = common.hashMap();
    map.put('label', '其他')
    map.put('power', (parseFloat(data6qita).toFixed(2)));
    map.put("proportion",0);
    data6List.add(map)
    logmsg("=======data6List========" + data6List)
    result.put("data6", data6List);
    var maxData6x = 1;
    if (data6sum != 0) {
      for (var i = 0; i < data6List.length; i++) {
        data6List[i].put("proportion", parseFloat(data6List[i].power/data6sum*100).toFixed(2));
        if (maxData6x <= parseFloat(data6List[i].power)) {
          maxData6x = data6List[i].power;
        }
      }
    }
    var data6PointCount2 = 0.1;
    // logmsg("=======maxData6x===1=====" + maxData6x)
    // logmsg("=======data6PointCount2=====00===" + data6PointCount2)
    if (maxData6x>0) {
      while (maxData6x > 1) {
        data6PointCount2 = data6PointCount2*10;
        maxData6x = maxData6x/10;
        // logmsg("=======maxData6x===1333=====" + maxData6x)
      }
    }
    // logmsg("=======data6PointCount2=====11===" + data6PointCount2)
    var data6seg = parseInt((Math.ceil(maxData6x*10)*data6PointCount2)/5)
    result.put("data6", data6List);
    result.put("data6Max", (Math.ceil(maxData6x*10)*data6PointCount2));
    result.put("data6seg", data6seg);

    //7、获取[当月异常费用项总金额和占比]
    //8、获取[各承运商异常费用总金额和占比]

    result.put("status","0");
    result.put("msg","success");
  } catch (e) {
    result.put("status","1");
    result.put("msg",e);
  } finally {
    logmsg("=======result=======" + common.toJson(result))
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(result))
  }
  logmsg("=======getCmbuOverseaKanbanData=======结束========")
}
httpHandlers.getCmbuOverseaKanbanData.path = '/app/getCmbuOverseaKanbanData'
