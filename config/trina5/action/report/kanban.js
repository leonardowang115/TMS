function logmsg(msg) {
    common.getLogger("**********kanban.js**********").info(msg);
}

//看板获取数据接口-CMBU国际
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
    var data5DateNow = new Date();
    var data5Month1 = data5DateNow.getFullYear().toString()+common.PrefixInteger((data5DateNow.getMonth()+1), 2).toString();
    var data5Year1 = data5DateNow.getFullYear().toString();
    data5DateNow.setMonth(data5DateNow.getMonth() - 12)
    var data5Month2 = data5DateNow.getFullYear().toString()+common.PrefixInteger((data5DateNow.getMonth()+1), 2).toString();
    var data5Year2 = data5DateNow.getFullYear().toString();
    logmsg("=======data5Year1========" + data5Year1)
    logmsg("=======data5Year2========" + data5Year2)
    logmsg("=======data5Month1========" + data5Month1)
    logmsg("=======data5Month2========" + data5Month2)
    var data5Sql1 = "select (case when orr.order_type like '%组件%' then '组件' else '原材料' end) as type, orr.sales_area, sum(orr.power) as power, count(1) as countt from tri_tm_order_release orr where to_char(orr.early_pickup_date + 1 / 3, 'yyyymm') = '"+ data5Month1 +"' and orr.order_type like '国际%' and orr.execute_bu = 'CMBU' group by (case when orr.order_type like '%组件%' then '组件' else '原材料'  end), orr.sales_area"
    var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
    logmsg("=======data5List1========" + data5List1)
    var data5Sql2 = "select (case when orr.order_type like '%组件%' then '组件' else '原材料' end) as type, orr.sales_area, sum(orr.power) as power, count(1) as countt from tri_tm_order_release orr where to_char(orr.early_pickup_date + 1 / 3, 'yyyymm') = '"+ data5Month2 +"' and orr.order_type like '国际%' and orr.execute_bu = 'CMBU' group by (case when orr.order_type like '%组件%' then '组件' else '原材料'  end), orr.sales_area"
    var data5List2 = $.queryService.jdbcTemplate.queryForList(data5Sql2);
    logmsg("=======data5List2========" + data5List2)
    var data5XarrList = common.arrayList();
    data5XarrList.add('APAC');
    data5XarrList.add('EU');
    data5XarrList.add('LAC');
    data5XarrList.add('MENA');
    data5XarrList.add('NA');
    data5XarrList.add('RMA');
    // ['APAC','EU','LAC','MENA','NA','RMA','原材料(柜)','设备(柜)','组件合计']
    var date5MwStr1 = data5Year1 + '年MW';
    var date5MwStr2 = data5Year2 + '年MW';
    var data5LiaojianCount1 = 0;
    var data5LiaojianCount2 = 0;
    var data5ZujianPower1 = 0;
    var data5ZujianPower2 = 0;
    //原材料柜量+组件总MW
    for (var i = 0; i < data5List1.length; i++) {
      if (data5List1[i].type == '原材料') {
        data5LiaojianCount1 = data5LiaojianCount1 + parseInt(data5List1[i].countt);
      }else {
        data5ZujianPower1 = data5ZujianPower1 + (data5List1[i].power/1000000);
      }
    }
    for (var i = 0; i < data5List2.length; i++) {
      if (data5List2[i].type == '原材料') {
        data5LiaojianCount2 = data5LiaojianCount2 + parseInt(data5List2[i].countt);
      }else {
        data5ZujianPower2 = data5ZujianPower2 + (data5List2[i].power/1000000);
      }
    }
    //组件兆瓦
    var data5XarrList1 = common.arrayList();
    var data5XarrList2 = common.arrayList();
    var data5YarrList1 = common.arrayList();
    for (var j = 0; j < data5XarrList.length; j++) {
      var data5Flag1 = false;
      var data5Flag2 = false;
      var data5proportion = 0;//比例
      //今年数据
      for (var i = 0; i < data5List1.length; i++) {
        if (data5XarrList[j] == data5List1[i].sales_area && data5List1[i].type == '组件') {
          data5Flag1 = true;
          data5XarrList1.add((parseFloat(data5List1[i].power/1000000).toFixed(2)));
          break;
        }
      }
      if (!data5Flag1) {
        data5XarrList1.add(0)
      }
      //去年同月数据
      for (var i = 0; i < data5List2.length; i++) {
        if (data5XarrList[j] == data5List2[i].sales_area && data5List2[i].type == '组件') {
          data5Flag2 = true;
          data5XarrList2.add((parseFloat(data5List2[i].power/1000000).toFixed(2)));
          break;
        }
      }
      if (!data5Flag2) {
        data5XarrList2.add(0)
      }

      //计算比例
      if (data5XarrList2[j] == 0 && data5XarrList1[j] != 0) {
        data5proportion = 100
      }else if (data5XarrList2[j] != 0 && data5XarrList1[j] == 0) {
        data5proportion = -100
      }else if (data5XarrList2[j] == 0 && data5XarrList1[j] == 0) {
        data5proportion = 0
      }else {
        data5proportion = parseFloat((data5XarrList1[j]-data5XarrList2[j])/data5XarrList2[j]*100).toFixed(2)
      }
      data5YarrList1.add(data5proportion)
    }
    //原材料
    data5XarrList1.add(data5LiaojianCount1)
    data5XarrList2.add(data5LiaojianCount2)
    data5YarrList1.add((data5LiaojianCount2 == 0 && data5LiaojianCount1 != 0) ? 100 : ((data5LiaojianCount2 != 0 && data5LiaojianCount1 == 0) ? -100 : ((data5LiaojianCount2 == 0 && data5LiaojianCount1 == 0) ? 0 : parseFloat((data5LiaojianCount1-data5LiaojianCount2)/data5LiaojianCount2*100).toFixed(2))))
    //设备
    data5XarrList1.add(0)
    data5XarrList2.add(0)
    data5YarrList1.add(0)
    //组件总量
    data5XarrList1.add(data5ZujianPower1)
    data5XarrList2.add(data5ZujianPower2)
    data5YarrList1.add((data5ZujianPower2 == 0 && data5ZujianPower1 != 0) ? 100 : ((data5ZujianPower2 != 0 && data5ZujianPower1 == 0) ? -100 : ((data5ZujianPower2 == 0 && data5ZujianPower1 == 0) ? 0 : parseFloat((data5ZujianPower1-data5ZujianPower2)/data5ZujianPower2*100).toFixed(2))))
    //计算Y轴最大值、最小值、分差值
    var maxData5x1 = 1;
    var minData5x1 = 0;
    var maxData5x2 = 100;
    var minData5x2 = -100;
    for (var i = 0; i < data5XarrList1.length; i++) {
      if (maxData5x1 <= parseFloat(data5XarrList1[i])) {
        maxData5x1 = data5XarrList1[i];
      }
    }
    for (var i = 0; i < data5XarrList2.length; i++) {
      if (maxData5x1 <= parseFloat(data5XarrList2[i])) {
        maxData5x1 = data5XarrList2[i];
      }
    }
    for (var i = 0; i < data5YarrList1.length; i++) {
      if (maxData5x2 <= parseFloat(data5YarrList1[i])) {
        maxData5x2 = data5YarrList1[i];
      }
      if (minData5x2 >= parseFloat(data5YarrList1[i])) {
        minData5x2 = data5YarrList1[i];
      }
    }

    if (maxData5x1 <= 0.5) {
      maxData5x1 = 0.5;
    }else if (maxData5x1 <= 1) {
      maxData5x1 = 1;
    }else if (maxData5x1 <= 5) {
      maxData5x1 = 5
    }else if (maxData5x1 <= 10) {
      maxData5x1 = 10
    }else {
      maxData5x1 = Math.ceil(maxData5x1/10)*10
    }
    logmsg("=======maxData5x2===1=====" + maxData5x2)
    logmsg("=======minData5x2===1=====" + minData5x2)
    maxData5x2 = maxData5x2>0 ? Math.ceil(maxData5x2/10)*10 : Math.floor(maxData5x2/10)*10;
    minData5x2 = minData5x2>0 ? Math.floor(minData5x2/10)*10 : Math.ceil(minData5x2/10)*10;
    logmsg("=======maxData5x2===2=====" + maxData5x2)
    logmsg("=======minData5x2===2=====" + minData5x2)
    var data5x2 = maxData5x2-minData5x2;
    logmsg("=======data5x2========" + data5x2)

    var data5seg1 = maxData5x1/5
    var data5seg2 = data5x2/5
    logmsg("=======data5seg2========" + data5seg2)
    result.put("data5XarrList1", data5XarrList1);
    result.put("data5XarrList2", data5XarrList2);
    result.put("data5YarrList1", data5YarrList1);
    result.put("data5Max1", maxData5x1);
    result.put("data5Max2", maxData5x2);
    result.put("data5Min2", minData5x2);
    result.put("data5seg1", data5seg1);
    result.put("data5seg2", data5seg2);
    result.put("date5MwStr1", date5MwStr1);
    result.put("date5MwStr2", date5MwStr2);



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
    var data7DateNow = new Date();
    var data7Month1 = data7DateNow.getFullYear().toString()+common.PrefixInteger((data7DateNow.getMonth()+1), 2).toString();
    logmsg("=======data7Month1========" + data7Month1)
    var data7Sql1 = "select * from (select t.rate_item,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.cost > 0 and t.currency = 'RMB' and t.cost_classification <> 'basic' and a.order_type like '国际%' and a.execute_bu = 'CMBU' group by t.rate_item) order by cost_sum desc"
    var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
    logmsg("=======data7List1========" + data7List1)
    // var data7Sql2 = "select * from (select t.rate_item,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.currency = 'USD' and t.cost_classification <> 'basic' and a.order_type like '国际%' and a.execute_bu = 'CMBU' group by t.rate_item) order by cost_sum desc"
    // var data7List2 = $.queryService.jdbcTemplate.queryForList(data7Sql2);
    // logmsg("=======data7List2========" + data7List2)
    var data7Sql3 = "select nvl(sum(t.cost), 0) as rmb_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.cost > 0 and t.currency = 'RMB' and a.order_type like '国际%' and a.execute_bu = 'CMBU'"
    var data7List3 = $.queryService.jdbcTemplate.queryForList(data7Sql3);
    logmsg("=======data7List3========" + data7List3)
    // var data7Sql4 = "select nvl(sum(t.cost), 0) as usd_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.currency = 'USD' and a.order_type like '国际%' and a.execute_bu = 'CMBU'"
    // var data7List4 = $.queryService.jdbcTemplate.queryForList(data7Sql4);
    // logmsg("=======data7List4========" + data7List4)
    var data7RmbSum = data7List3[0].rmb_sum;
    // var data7UsdSum = data7List4[0].usd_sum;

    var data7RmbList = common.arrayList();
    var data7count = 5;
    var data7qita = 0
    for (var i = 0; i < data7List1.length; i++) {
      if (!common.isNullOrEmpty(data7List1[i].rate_item) && data7List1[i].rate_item!='undefined' && data7count > 0) {
        var map = common.hashMap();
        map.put("rate_item", data7List1[i].rate_item);
        map.put("cost", parseFloat(data7List1[i].cost_sum/10000).toFixed(4));
        if (data7RmbSum == 0 || common.isNullOrEmpty(data7RmbSum)) {
          map.put("proportion",100);
        }else {
          map.put("proportion",parseFloat(data7List1[i].cost_sum/data7RmbSum*100).toFixed(2));
        }
        data7RmbList.add(map)
      }else {
        data7qita = data7qita + ((data7List1[i].cost_sum/10)*10);
      }
      data7count--;
    }
    var map = common.hashMap();
    map.put('rate_item', '其他')
    if (data7qita == 0) {
      map.put('cost', 0);
    }else {
      map.put('cost', (parseFloat(data7qita/10000).toFixed(4)));
    }
    if (data7RmbSum == 0 || common.isNullOrEmpty(data7RmbSum)) {
      map.put("proportion",100);
    }else {
      map.put("proportion",parseFloat(data7qita/data7RmbSum*100).toFixed(2));
    }
    data7RmbList.add(map)
    logmsg("=======data7RmbList========" + data7RmbList)
    var maxData7x1 = 0;
    var maxData7x2 = 0;
    for (var i = 0; i < data7RmbList.length; i++) {
      if (maxData7x1 <= parseFloat(data7RmbList[i].cost)) {
        maxData7x1 = data7RmbList[i].cost;
      }
      if (maxData7x2 <= parseFloat(data7RmbList[i].proportion)) {
        maxData7x2 = data7RmbList[i].proportion;
      }
    }
    if (maxData7x1 <= 0.5) {
      maxData7x1 = 0.5;
    }else if (maxData7x1 <= 1) {
      maxData7x1 = 1;
    }else if (maxData7x1 <= 5) {
      maxData7x1 = 5
    }else if (maxData7x1 <= 10) {
      maxData7x1 = 10
    }else {
      maxData7x1 = Math.ceil(maxData7x1/10)*10
    }

    if (maxData7x2 <= 0.5) {
      maxData7x2 = 0.5;
    }else if (maxData7x2 <= 1) {
      maxData7x2 = 1;
    }else if (maxData7x2 <= 5) {
      maxData7x2 = 5
    }else if (maxData7x2 <= 10) {
      maxData7x2 = 10
    }else {
      maxData7x2 = Math.ceil(maxData7x2/10)*10
    }
    var data7seg1 = maxData7x1/5
    var data7seg2 = maxData7x2/5
    result.put("data7Rmb", data7RmbList);
    result.put("data7Max1", maxData7x1);
    result.put("data7Max2", maxData7x2);
    result.put("data7seg1", data7seg1);
    result.put("data7seg2", data7seg2);

    //8、获取[各承运商异常费用总金额和占比]
    var data8DateNow = new Date();
    var data8Month1 = data8DateNow.getFullYear().toString()+common.PrefixInteger((data8DateNow.getMonth()+1), 2).toString();
    logmsg("=======data8Month1========" + data8Month1)
    var data8Sql1 = "select * from (select a.carrier,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data8Month1 +"' and t.cost > 0 and t.currency = 'RMB' and t.cost_classification <> 'basic' and a.order_type like '国际%' and a.execute_bu = 'CMBU' group by a.carrier) order by cost_sum desc"
    var data8List1 = $.queryService.jdbcTemplate.queryForList(data8Sql1);
    logmsg("=======data8List1========" + data8List1)
    var data8Sql3 = "select a.carrier,nvl(sum(t.cost), 0) as rmb_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data8Month1 +"' and t.cost > 0 and t.currency = 'RMB' and a.order_type like '国际%' and a.execute_bu = 'CMBU' group by a.carrier"
    var data8List3 = $.queryService.jdbcTemplate.queryForList(data8Sql3);
    logmsg("=======data8List3========" + data8List3)
    var data8RmbList = common.arrayList();
    var data8count = 5;
    var data8qita = 0
    var data8qitaSum = 0
    var data8CarrierMap = common.hashMap();
    for (var i = 0; i < data8List1.length; i++) {
      if (!common.isNullOrEmpty(data8List1[i].carrier) && data8List1[i].carrier!='undefined' && data8count > 0) {
        var data8RmbFlag = true;
        for (var j = 0; j < data8List3.length; j++) {
          if (data8List1[i].carrier == data8List3[j].carrier) {
            data8RmbFlag = false;
            var map = common.hashMap();
            map.put("carrier", data8List1[i].carrier);
            map.put("cost", parseFloat(data8List1[i].cost_sum/10000).toFixed(4));
            if (data8List3[j].rmb_sum == 0 || common.isNullOrEmpty(data8List3[j].rmb_sum)) {
              map.put("proportion",100);
            }else {
              map.put("proportion",parseFloat(data8List1[i].cost_sum/data8List3[j].rmb_sum*100).toFixed(2));
            }
            data8RmbList.add(map)
          }
        }
        if (data8RmbFlag) {
          var map = common.hashMap();
          map.put("carrier", data8List1[i].carrier);
          map.put("cost", parseFloat(data8List1[i].cost_sum/10000).toFixed(4));
          map.put("proportion",100);
          data8RmbList.add(map)
        }
        data8CarrierMap.put(data8List1[i].carrier, 1);
      }else {
        data8qita = data8qita + ((data8List1[i].cost_sum/10)*10);
      }
      data8count--;
    }
    for (var i = 0; i < data8List3.length; i++) {
      if (!data8CarrierMap[data8List3[i].carrier]) {
        data8qitaSum = data8qitaSum + ((data8List3[i].cost_sum/10)*10);
      }
    }
    var map = common.hashMap();
    map.put('carrier', '其他')
    if (data8qita == 0) {
      map.put('cost', 0);
    }else {
      map.put('cost', (parseFloat(data8qita/10000).toFixed(4)));
    }
    if (data8qitaSum == 0 || common.isNullOrEmpty(data8qitaSum)) {
      map.put("proportion",100);
    }else {
      map.put("proportion",parseFloat(data8qita/data8qitaSum*100).toFixed(2));
    }
    data8RmbList.add(map)
    logmsg("=======data8RmbList========" + data8RmbList)
    var maxData8x1 = 0;
    var maxData8x2 = 0;
    for (var i = 0; i < data8RmbList.length; i++) {
      if (maxData8x1 <= parseFloat(data8RmbList[i].cost)) {
        maxData8x1 = data8RmbList[i].cost;
      }
      if (maxData8x2 <= parseFloat(data8RmbList[i].proportion)) {
        maxData8x2 = data8RmbList[i].proportion;
      }
    }
    if (maxData8x1 <= 0.5) {
      maxData8x1 = 0.5;
    }else if (maxData8x1 <= 1) {
      maxData8x1 = 1;
    }else if (maxData8x1 <= 5) {
      maxData8x1 = 5
    }else if (maxData8x1 <= 10) {
      maxData8x1 = 10
    }else {
      maxData8x1 = Math.ceil(maxData8x1/10)*10
    }

    if (maxData8x2 <= 0.5) {
      maxData8x2 = 0.5;
    }else if (maxData8x2 <= 1) {
      maxData8x2 = 1;
    }else if (maxData8x2 <= 5) {
      maxData8x2 = 5
    }else if (maxData8x2 <= 10) {
      maxData8x2 = 10
    }else {
      maxData8x2 = Math.ceil(maxData8x2/10)*10
    }
    var data8seg1 = maxData8x1/5
    var data8seg2 = maxData8x2/5
    result.put("data8Rmb", data8RmbList);
    result.put("data8Max1", maxData8x1);
    result.put("data8Max2", maxData8x2);
    result.put("data8seg1", data8seg1);
    result.put("data8seg2", data8seg2);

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

//看板获取数据接口-CMBU国内
httpHandlers.getCmbuInladKanbanData = function ($, httpRequest, httpResponse) {
  logmsg("=======getCmbuInladKanbanData=======开始========")
  var userTenant = $.getUser().getTenant();
  var userName = $.userName;
  logmsg("=========userTenant=======" + userTenant);
  logmsg("=========userName=======" + userName);
  var result = common.hashMap();

  try {
    //1、获取全年累计柜量及当月柜量信息
    var data1Sql1 = "select (case when orr.order_type like '%组件%' then '组件' else '原材料' end) as type,orr.channel,sum(orr.power) as power, count(1) as countt from tri_tm_shipment orr where to_char(orr.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and orr.order_type like '国内%' and orr.execute_bu = 'CMBU' group by (case when orr.order_type like '%组件%' then '组件' else '原材料' end),orr.channel";
    var data1List1 = $.queryService.jdbcTemplate.queryForList(data1Sql1);
    var data1Sql2 = "select (case when orr.order_type like '%组件%' then '组件' else '原材料' end) as type,orr.channel,sum(orr.power) as power, count(1) as countt from tri_tm_shipment orr where to_char(orr.insert_date+1/3, 'yyyymm') = to_char(sysdate, 'yyyymm') and orr.order_type like '国内%' and orr.execute_bu = 'CMBU' group by (case when orr.order_type like '%组件%' then '组件' else '原材料' end),orr.channel";
    var data1List2 = $.queryService.jdbcTemplate.queryForList(data1Sql2);
    var yearCount = 0;
    var yearComponentCount = 0;
    var yearUTILITYPower = '-';
    var yearDISTRIBUTIONPower = '-';
    var yearMaterialsCount = 0;
    for (var i = 0; i < data1List1.length; i++) {
      yearCount = yearCount + data1List1[i].countt;
      if (!common.isNullOrEmpty(data1List1[i].channel) && data1List1[i].channel != 'undefined') {
        if (data1List1[i].type == '组件') {
          yearComponentCount = yearComponentCount + data1List1[i].countt;
          if (data1List1[i].channel.toString().toUpperCase() == 'UTILITY') {
            //直销
            yearUTILITYPower = (yearUTILITYPower=='-') ? parseFloat(data1List1[i].power/1000000000).toFixed(2) : (yearUTILITYPower + parseFloat(data1List1[i].power/1000000000).toFixed(2));
          }else if (data1List1[i].channel.toString().toUpperCase() == 'DISTRIBUTION') {
            //分销
            yearDISTRIBUTIONPower = (yearDISTRIBUTIONPower=='-') ? parseFloat(data1List1[i].power/1000000000).toFixed(2) : (yearDISTRIBUTIONPower + parseFloat(data1List1[i].power/1000000000).toFixed(2));
          }
        }else {
          yearMaterialsCount = yearMaterialsCount + data1List1[i].countt;
        }
      }
    }
    if (yearCount == 0) {
      yearCount = '-'
    }
    if (yearComponentCount == 0) {
      yearComponentCount = '-'
    }
    if (yearMaterialsCount == 0) {
      yearMaterialsCount = '-'
    }

    var monthCount = 0;
    var monthNow = '当月车次';
    var monthComponentCount = 0;
    var monthUTILITYPower = '-';
    var monthDISTRIBUTIONPower = '-';
    var monthMaterialsCount = 0;
    for (var i = 0; i < data1List2.length; i++) {
      monthCount = monthCount + data1List2[i].countt;
      if (data1List2[i].type == '组件') {
        monthComponentCount = monthComponentCount + data1List2[i].countt;
        if (data1List2[i].channel.toString().toUpperCase() == 'UTILITY') {
          //直销
          monthUTILITYPower = (monthUTILITYPower=='-') ? parseFloat(data1List2[i].power/1000000000).toFixed(2) : (monthUTILITYPower + parseFloat(data1List2[i].power/1000000000).toFixed(2));
        }else if (data1List2[i].channel.toString().toUpperCase() == 'DISTRIBUTION') {
          //分销
          monthDISTRIBUTIONPower = (monthDISTRIBUTIONPower=='-') ? parseFloat(data1List2[i].power/1000000000).toFixed(2) : (monthDISTRIBUTIONPower + parseFloat(data1List2[i].power/1000000000).toFixed(2));
        }
      }else {
        monthMaterialsCount = monthMaterialsCount + data1List2[i].countt;
      }
    }
    if (monthCount == 0) {
      monthCount = '-'
    }
    if (monthComponentCount == 0) {
      monthComponentCount = '-'
    }
    if (monthMaterialsCount == 0) {
      monthMaterialsCount = '-'
    }
    var dateNow = new Date();
    var monthNow = dateNow.getFullYear().toString()+'年'+(dateNow.getMonth()+1).toString()+'月车次';

    var data1Map = common.hashMap();
    data1Map.put("yearCount", yearCount);
    data1Map.put("yearComponentCount", yearComponentCount);
    data1Map.put("yearUTILITYPower", yearUTILITYPower);
    data1Map.put("yearDISTRIBUTIONPower", yearDISTRIBUTIONPower);
    data1Map.put("yearMaterialsCount", yearMaterialsCount);
    data1Map.put("monthNow", monthNow);
    data1Map.put("monthCount", monthCount);
    data1Map.put("monthComponentCount", monthComponentCount);
    data1Map.put("monthUTILITYPower", monthUTILITYPower);
    data1Map.put("monthDISTRIBUTIONPower", monthDISTRIBUTIONPower);
    data1Map.put("monthMaterialsCount", monthMaterialsCount);
    result.put("data1", data1Map);

    //2、获取[当年度各城市收货直销MW和占比]情况
    var data2Sql1 = "select * from (select loc.city,sum(t.power) as power from tri_tm_shipment t left join tri_md_location loc on loc.id = t.dest_location_id where t.channel = 'UTILITY' and loc.city is not null and t.power <> 0 and t.power is not null and to_char(t.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and t.order_type like '国内%' and t.execute_bu = 'CMBU' group by loc.city) order by power desc";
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
    if (data2qita != 0) {
      var map = common.hashMap();
      map.put('city', '其他')
      map.put('power', (parseFloat(data2qita).toFixed(2)));
      data2List.add(map)
    }
    result.put("data2", data2List);

    //3、获取[当年度各收货城市分销MW和占比]情况
    var data3Sql1 = "select * from (select loc.city,sum(t.power) as power from tri_tm_shipment t left join tri_md_location loc on loc.id = t.dest_location_id where t.channel = 'DISTRIBUTION' and loc.city is not null and t.power <> 0 and t.power is not null and to_char(t.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and t.order_type like '国内%' and t.execute_bu = 'CMBU' group by loc.city) order by power desc";
    var data3List1 = $.queryService.jdbcTemplate.queryForList(data3Sql1);
    logmsg("=======data3List1========" + data3List1)
    var data3List = common.arrayList();
    var data3count = 6;
    var data3qita = 0;
    for (var i = 0; i < data3List1.length; i++) {
      if (!common.isNullOrEmpty(data3List1[i].city) && data3List1[i].city!='undefined' && data3count > 0) {
        var map = common.hashMap();
        map.put('city', data3List1[i].city)
        map.put('power', (parseFloat(data3List1[i].power/1000000).toFixed(2)))
        data3List.add(map);
      }else {
        data3qita = data3qita + (data3List1[i].power/1000000);
      }
      data3count--;
    }
    if (data3qita != 0) {
      var map = common.hashMap();
      map.put('city', '其他')
      map.put('power', (parseFloat(data3qita).toFixed(2)));
      data3List.add(map)
    }
    result.put("data3", data3List);

    //4、地图-
    var data4Sql1 = "select loc1.city as sour_city, d1.longitude as sour_lon, d1.latitude as sour_lat, loc2.city as dest_city, d2.longitude as dest_lon, d2.latitude as dest_lat, count(1) as countt from tri_tm_shipment t left join tri_md_location loc1 on to_char(loc1.id) = t.source_location_id left join tri_md_location loc2 on to_char(loc2.id) = t.dest_location_id left join tri_md_logwire_division d1 on d1.name = loc1.city left join tri_md_logwire_division d2 on d2.name = loc2.city where loc1.city <> loc2.city and d1.longitude is not null and d1.latitude is not null and d2.longitude is not null and d2.latitude is not null and to_char(t.insert_date + 1 / 3, 'yyyymm') = to_char(sysdate, 'yyyymm') and t.order_type like '国内%' and t.execute_bu = 'CMBU' group by loc1.city, d1.longitude, d1.latitude, loc2.city, d2.longitude, d2.latitude"
    var data4List1 = $.queryService.jdbcTemplate.queryForList(data4Sql1);
    logmsg("=======data4List1========" + data4List1)
    var latLonMap = common.hashMap();//城市+经纬度基础数据
    var data4Series1 = common.arrayList();
    var data4Series2Map = common.hashMap();
    for (var i = 0; i < data4List1.length; i++) {
      //地图点经纬度数据
      var data4list11 = common.arrayList();
      data4list11.add(data4List1[i].sour_lon);
      data4list11.add(data4List1[i].sour_lat);
      latLonMap.put(data4List1[i].sour_city, data4list11);
      var data4list12 = common.arrayList();
      data4list12.add(data4List1[i].dest_lon);
      data4list12.add(data4List1[i].dest_lat);
      latLonMap.put(data4List1[i].dest_city, data4list12);

      //绘制地图线路数据
      var data4map21 = common.hashMap();
      var data4list21 = common.arrayList();
      data4list21.add(data4list11);
      data4list21.add(data4list12);
      data4map21.put("fromName", data4List1[i].sour_city);
      data4map21.put("toName", data4List1[i].dest_city);
      data4map21.put("coords", data4list21);
      data4Series1.add(data4map21);

      //处理各个城市点的车次数数据(发货+收货)
      if (!data4Series2Map[data4List1[i].sour_city]) {
        var map = common.hashMap();
        map.put("dispatch", parseInt(data4List1[i].countt));
        map.put("receipt", 0);
        map.put("all", parseInt(data4List1[i].countt));
        data4Series2Map.put(data4List1[i].sour_city, map);
      }else {
        var dispatchCount = data4Series2Map.get(data4List1[i].sour_city).get("dispatch");
        data4Series2Map.get(data4List1[i].sour_city).put("dispatch", dispatchCount + parseInt(data4List1[i].countt));
        var allCount = data4Series2Map.get(data4List1[i].sour_city).get("all");
        data4Series2Map.get(data4List1[i].sour_city).put("all", allCount + parseInt(data4List1[i].countt));
      }

      if (!data4Series2Map[data4List1[i].dest_city]) {
        var map = common.hashMap();
        map.put("dispatch", 0);
        map.put("receipt", parseInt(data4List1[i].countt));
        map.put("all", parseInt(data4List1[i].countt));
        data4Series2Map.put(data4List1[i].dest_city, map);
      }else {
        var dispatchCount = data4Series2Map.get(data4List1[i].dest_city).get("receipt");
        data4Series2Map.get(data4List1[i].dest_city).put("receipt", dispatchCount + parseInt(data4List1[i].countt))
        var allCount = data4Series2Map.get(data4List1[i].dest_city).get("all");
        data4Series2Map.get(data4List1[i].dest_city).put("all", allCount + parseInt(data4List1[i].countt));
      }
    }
    //整理各个城市点的数据
    logmsg("=======data4Series2Map========" + data4Series2Map)
    var data4Series2 = common.arrayList();
    for (var key in data4Series2Map) {
      var map = common.hashMap();
      map.put("name", key);
      var list = common.arrayList();
      list.add(latLonMap.get(key)[0]);
      list.add(latLonMap.get(key)[1]);
      list.add(data4Series2Map.get(key).get("all"));
      list.add(data4Series2Map.get(key).get("dispatch"));
      list.add(data4Series2Map.get(key).get("receipt"));
      map.put("value", list);
      data4Series2.add(map);
    }
    result.put("data4Series1", data4Series1);
    result.put("data4Series2", data4Series2);

    //5、获取[月度发货量和车次]数据
    var data5DateNow = new Date();
    var data5DateYearNow = data5DateNow.getFullYear().toString();
    var data5DateMonthNow = parseInt(data5DateNow.getMonth()+1);
    logmsg("=======data5DateMonthNow========" + data5DateMonthNow)
    var data5DateMonthList = common.arrayList();//获取本年度月份列表
    for (var i = 0; i < data5DateMonthNow; i++) {
      data5DateMonthList.add(data5DateYearNow+(common.PrefixInteger(i+1, 2).toString()))
    }
    var data5Sql1 = "select * from (select to_char(orr.insert_date + 1 / 3, 'yyyymm') as month1, to_char(orr.insert_date + 1 / 3, 'mm') as month2,nvl(sum(orr.power), 0) as power,count(1) as countt from tri_tm_shipment orr where to_char(orr.insert_date + 1 / 3, 'yyyy') = to_char(sysdate, 'yyyy') and orr.order_type like '国内%' and orr.execute_bu = 'CMBU' group by to_char(orr.insert_date + 1 / 3, 'yyyymm'),to_char(orr.insert_date + 1 / 3, 'mm')) order by month1"
    var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
    logmsg("=======data5List1========" + data5List1)
    var data5List = common.arrayList();
    for (var i = 0; i < data5List1.length; i++) {
      if (!common.isNullOrEmpty(data5List1[i].month1) && data5List1[i].month1!='undefined') {
        var map = common.hashMap();
        map.put("month", parseInt(data5List1[i].month2)+'月');
        map.put("power", parseFloat(data5List1[i].power/1000000000).toFixed(4));
        map.put("count", parseInt(data5List1[i].countt));
        data5List.add(map)
      }
    }
    logmsg("=======data5List========" + data5List)
    var maxData5x1 = 0;
    var maxData5x2 = 0;
    for (var i = 0; i < data5List.length; i++) {
      if (maxData5x1 <= parseFloat(data5List[i].power)) {
        maxData5x1 = data5List[i].power;
      }
      if (maxData5x2 <= parseFloat(data5List[i].count)) {
        maxData5x2 = data5List[i].count;
      }
    }

    if (maxData5x1 <= 0.05) {
      maxData5x1 = 0.05;
    }else if (maxData5x1 <= 0.1) {
      maxData5x1 = 0.1;
    }else if (maxData5x1 <= 0.5) {
      maxData5x1 = 0.5;
    }else if (maxData5x1 <= 1) {
      maxData5x1 = 1;
    }else if (maxData5x1 <= 5) {
      maxData5x1 = 5
    }else if (maxData5x1 <= 10) {
      maxData5x1 = 10
    }else {
      maxData5x1 = Math.ceil(maxData5x1/10)*10
    }

    if (maxData5x2 <= 0.5) {
      maxData5x2 = 0.5;
    }else if (maxData5x2 <= 1) {
      maxData5x2 = 1;
    }else if (maxData5x2 <= 5) {
      maxData5x2 = 5
    }else if (maxData5x2 <= 10) {
      maxData5x2 = 10
    }else {
      maxData5x2 = Math.ceil(maxData5x2/10)*10
    }
    var data5seg1 = maxData5x1/5
    var data5seg2 = maxData5x2/5
    result.put("data5List", data5List);
    result.put("data5Max1", maxData5x1);
    result.put("data5Max2", maxData5x2);
    result.put("data5seg1", data5seg1);
    result.put("data5seg2", data5seg2);

    //6、获取[当年度各招标方式发货MW和占比]
    var data6Sql1 = "select * from (select c1.label, sum(orr.power) as power, count(1) as countt from tri_tm_order_release orr left join tri_choice c1 on c1.value = orr.quotation_form and c1.category = 'quotation_form' where to_char(orr.insert_date + 1 / 3, 'yyyy') = to_char(sysdate, 'yyyy')  and orr.order_type like '国内%'  and orr.execute_bu = 'CMBU' group by c1.label) order by power desc"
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
    var data7DateNow = new Date();
    var data7Month1 = data7DateNow.getFullYear().toString()+common.PrefixInteger((data7DateNow.getMonth()+1), 2).toString();
    logmsg("=======data7Month1========" + data7Month1)
    var data7Sql1 = "select * from (select t.rate_item,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.cost > 0 and t.currency = 'RMB' and t.cost_classification <> 'basic' and a.order_type like '国内%' and a.execute_bu = 'CMBU' group by t.rate_item) order by cost_sum desc"
    var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
    logmsg("=======data7List1========" + data7List1)
    // var data7Sql2 = "select * from (select t.rate_item,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.currency = 'USD' and t.cost_classification <> 'basic' and a.order_type like '国内%' and a.execute_bu = 'CMBU' group by t.rate_item) order by cost_sum desc"
    // var data7List2 = $.queryService.jdbcTemplate.queryForList(data7Sql2);
    // logmsg("=======data7List2========" + data7List2)
    var data7Sql3 = "select nvl(sum(t.cost), 0) as rmb_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.cost > 0 and t.currency = 'RMB' and a.order_type like '国内%' and a.execute_bu = 'CMBU'"
    var data7List3 = $.queryService.jdbcTemplate.queryForList(data7Sql3);
    logmsg("=======data7List3========" + data7List3)
    // var data7Sql4 = "select nvl(sum(t.cost), 0) as usd_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.currency = 'USD' and a.order_type like '国内%' and a.execute_bu = 'CMBU'"
    // var data7List4 = $.queryService.jdbcTemplate.queryForList(data7Sql4);
    // logmsg("=======data7List4========" + data7List4)
    var data7RmbSum = data7List3[0].rmb_sum;
    // var data7UsdSum = data7List4[0].usd_sum;

    var data7RmbList = common.arrayList();
    var data7count = 5;
    var data7qita = 0
    for (var i = 0; i < data7List1.length; i++) {
      if (!common.isNullOrEmpty(data7List1[i].rate_item) && data7List1[i].rate_item!='undefined' && data7count > 0) {
        var map = common.hashMap();
        map.put("rate_item", data7List1[i].rate_item);
        map.put("cost", parseFloat(data7List1[i].cost_sum/10000).toFixed(4));
        if (data7RmbSum == 0 || common.isNullOrEmpty(data7RmbSum)) {
          map.put("proportion",100);
        }else {
          map.put("proportion",parseFloat(data7List1[i].cost_sum/data7RmbSum*100).toFixed(2));
        }
        data7RmbList.add(map)
      }else {
        data7qita = data7qita + ((data7List1[i].cost_sum/10)*10);
      }
      data7count--;
    }
    var map = common.hashMap();
    map.put('rate_item', '其他')
    if (data7qita == 0) {
      map.put('cost', 0);
    }else {
      map.put('cost', (parseFloat(data7qita/10000).toFixed(4)));
    }
    if (data7RmbSum == 0 || common.isNullOrEmpty(data7RmbSum)) {
      map.put("proportion",100);
    }else {
      map.put("proportion",parseFloat(data7qita/data7RmbSum*100).toFixed(2));
    }
    data7RmbList.add(map)
    logmsg("=======data7RmbList========" + data7RmbList)
    var maxData7x1 = 0;
    var maxData7x2 = 0;
    for (var i = 0; i < data7RmbList.length; i++) {
      if (maxData7x1 <= parseFloat(data7RmbList[i].cost)) {
        maxData7x1 = data7RmbList[i].cost;
      }
      if (maxData7x2 <= parseFloat(data7RmbList[i].proportion)) {
        maxData7x2 = data7RmbList[i].proportion;
      }
    }
    if (maxData7x1 <= 0.5) {
      maxData7x1 = 0.5;
    }else if (maxData7x1 <= 1) {
      maxData7x1 = 1;
    }else if (maxData7x1 <= 5) {
      maxData7x1 = 5
    }else if (maxData7x1 <= 10) {
      maxData7x1 = 10
    }else {
      maxData7x1 = Math.ceil(maxData7x1/10)*10
    }

    if (maxData7x2 <= 0.5) {
      maxData7x2 = 0.5;
    }else if (maxData7x2 <= 1) {
      maxData7x2 = 1;
    }else if (maxData7x2 <= 5) {
      maxData7x2 = 5
    }else if (maxData7x2 <= 10) {
      maxData7x2 = 10
    }else {
      maxData7x2 = Math.ceil(maxData7x2/10)*10
    }
    var data7seg1 = maxData7x1/5
    var data7seg2 = maxData7x2/5
    result.put("data7Rmb", data7RmbList);
    result.put("data7Max1", maxData7x1);
    result.put("data7Max2", maxData7x2);
    result.put("data7seg1", data7seg1);
    result.put("data7seg2", data7seg2);

    //8、获取[各承运商异常费用总金额和占比]
    var data8DateNow = new Date();
    var data8Month1 = data8DateNow.getFullYear().toString()+common.PrefixInteger((data8DateNow.getMonth()+1), 2).toString();
    logmsg("=======data8Month1========" + data8Month1)
    var data8Sql1 = "select * from (select a.carrier,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data8Month1 +"' and t.cost > 0 and t.currency = 'RMB' and t.cost_classification <> 'basic' and a.order_type like '国内%' and a.execute_bu = 'CMBU' group by a.carrier) order by cost_sum desc"
    var data8List1 = $.queryService.jdbcTemplate.queryForList(data8Sql1);
    logmsg("=======data8List1========" + data8List1)
    var data8Sql3 = "select a.carrier,nvl(sum(t.cost), 0) as rmb_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data8Month1 +"' and t.cost > 0 and t.currency = 'RMB' and a.order_type like '国内%' and a.execute_bu = 'CMBU' group by a.carrier"
    var data8List3 = $.queryService.jdbcTemplate.queryForList(data8Sql3);
    logmsg("=======data8List3========" + data8List3)
    var data8RmbList = common.arrayList();
    var data8count = 5;
    var data8qita = 0
    var data8qitaSum = 0
    var data8CarrierMap = common.hashMap();
    for (var i = 0; i < data8List1.length; i++) {
      if (!common.isNullOrEmpty(data8List1[i].carrier) && data8List1[i].carrier!='undefined' && data8count > 0) {
        var data8RmbFlag = true;
        for (var j = 0; j < data8List3.length; j++) {
          if (data8List1[i].carrier == data8List3[j].carrier) {
            data8RmbFlag = false;
            var map = common.hashMap();
            map.put("carrier", data8List1[i].carrier);
            map.put("cost", parseFloat(data8List1[i].cost_sum/10000).toFixed(4));
            if (data8List3[j].rmb_sum == 0 || common.isNullOrEmpty(data8List3[j].rmb_sum)) {
              map.put("proportion",100);
            }else {
              map.put("proportion",parseFloat(data8List1[i].cost_sum/data8List3[j].rmb_sum*100).toFixed(2));
            }
            data8RmbList.add(map)
          }
        }
        if (data8RmbFlag) {
          var map = common.hashMap();
          map.put("carrier", data8List1[i].carrier);
          map.put("cost", parseFloat(data8List1[i].cost_sum/10000).toFixed(4));
          map.put("proportion",100);
          data8RmbList.add(map)
        }
        data8CarrierMap.put(data8List1[i].carrier, 1);
      }else {
        data8qita = data8qita + ((data8List1[i].cost_sum/10)*10);
      }
      data8count--;
    }
    for (var i = 0; i < data8List3.length; i++) {
      if (!data8CarrierMap[data8List3[i].carrier]) {
        data8qitaSum = data8qitaSum + ((data8List3[i].cost_sum/10)*10);
      }
    }
    var map = common.hashMap();
    map.put('carrier', '其他')
    if (data8qita == 0) {
      map.put('cost', 0);
    }else {
      map.put('cost', (parseFloat(data8qita/10000).toFixed(4)));
    }
    if (data8qitaSum == 0 || common.isNullOrEmpty(data8qitaSum)) {
      map.put("proportion",100);
    }else {
      map.put("proportion",parseFloat(data8qita/data8qitaSum*100).toFixed(2));
    }
    data8RmbList.add(map)
    logmsg("=======data8RmbList========" + data8RmbList)
    var maxData8x1 = 0;
    var maxData8x2 = 0;
    for (var i = 0; i < data8RmbList.length; i++) {
      if (maxData8x1 <= parseFloat(data8RmbList[i].cost)) {
        maxData8x1 = data8RmbList[i].cost;
      }
      if (maxData8x2 <= parseFloat(data8RmbList[i].proportion)) {
        maxData8x2 = data8RmbList[i].proportion;
      }
    }
    if (maxData8x1 <= 0.5) {
      maxData8x1 = 0.5;
    }else if (maxData8x1 <= 1) {
      maxData8x1 = 1;
    }else if (maxData8x1 <= 5) {
      maxData8x1 = 5
    }else if (maxData8x1 <= 10) {
      maxData8x1 = 10
    }else {
      maxData8x1 = Math.ceil(maxData8x1/10)*10
    }

    if (maxData8x2 <= 0.5) {
      maxData8x2 = 0.5;
    }else if (maxData8x2 <= 1) {
      maxData8x2 = 1;
    }else if (maxData8x2 <= 5) {
      maxData8x2 = 5
    }else if (maxData8x2 <= 10) {
      maxData8x2 = 10
    }else {
      maxData8x2 = Math.ceil(maxData8x2/10)*10
    }
    var data8seg1 = maxData8x1/5
    var data8seg2 = maxData8x2/5
    result.put("data8Rmb", data8RmbList);
    result.put("data8Max1", maxData8x1);
    result.put("data8Max2", maxData8x2);
    result.put("data8seg1", data8seg1);
    result.put("data8seg2", data8seg2);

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
  logmsg("=======getCmbuInladKanbanData=======结束========")
}
httpHandlers.getCmbuInladKanbanData.path = '/app/getCmbuInladKanbanData'

//看板获取数据接口-TBU国际
httpHandlers.getTbuOverseaKanbanData = function ($, httpRequest, httpResponse) {
  logmsg("=======getTbuOverseaKanbanData=======开始========")
  var userTenant = $.getUser().getTenant();
  var userName = $.userName;
  logmsg("=========userTenant=======" + userTenant);
  logmsg("=========userName=======" + userName);
  var result = common.hashMap();

  try {
    //1、获取全年累计柜量及当月柜量信息
    var data1Sql1 = "select count(1) as countt from tri_tm_shipment orr where to_char(orr.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and orr.order_type like '国际%' and orr.execute_bu = 'TBU'";
    var data1List1 = $.queryService.jdbcTemplate.queryForList(data1Sql1);
    var data1Sql2 = "select count(1) as countt from tri_tm_shipment orr where to_char(orr.insert_date+1/3, 'yyyymm') = to_char(sysdate, 'yyyymm') and orr.order_type like '国际%' and orr.execute_bu = 'TBU'";
    var data1List2 = $.queryService.jdbcTemplate.queryForList(data1Sql2);
    var yearCount = 0;
    if (data1List1.length > 0) {
      if (!common.isNullOrEmpty(data1List1[0].countt) && data1List1[0].countt != 0) {
        yearCount = parseInt(data1List1[0].countt)
      }
    }

    var monthCount = 0;
    var monthNow = '当月车次';
    if (data1List2.length > 0) {
      if (!common.isNullOrEmpty(data1List2[0].countt) && data1List2[0].countt != 0) {
        monthCount = parseInt(data1List2[0].countt)
      }
    }

    var dateNow = new Date();
    var monthNow = dateNow.getFullYear().toString()+'年'+(dateNow.getMonth()+1).toString()+'月柜量';

    var data1Map = common.hashMap();
    data1Map.put("yearCount", yearCount);
    data1Map.put("monthNow", monthNow);
    data1Map.put("monthCount", monthCount);
    result.put("data1", data1Map);

    //2、获取[月度各港口发货柜量]情况
    var data2Sql1 = "select * from (select loc.city,count(1) as countt from tri_tm_order_release t left join tri_md_location loc on loc.id = t.port_of_source_location_id where to_char(t.insert_date+1/3, 'yyyymm') = to_char(sysdate, 'yyyymm') and t.order_type like '国际%' and t.execute_bu = 'TBU' group by loc.city) order by countt desc";
    var data2List1 = $.queryService.jdbcTemplate.queryForList(data2Sql1);
    logmsg("=======data2List1========" + data2List1)
    var data2List = common.arrayList();
    var data2count = 6;
    var data2qita = 0;
    for (var i = 0; i < data2List1.length; i++) {
      if (!common.isNullOrEmpty(data2List1[i].city) && data2List1[i].city!='undefined' && data2count > 0) {
        var map = common.hashMap();
        map.put('city', data2List1[i].city)
        map.put('countt', parseInt(data2List1[i].countt))
        data2List.add(map);
      }else {
        data2qita = data2qita + (data2List1[i].power/1000000);
      }
      data2count--
    }
    var map = common.hashMap();
    map.put('city', '其他')
    map.put('countt', (parseFloat(data2qita).toFixed(2)));
    data2List.add(map)
    result.put("data2", data2List);

    //3、获取[月度各船公司的发货柜量]情况
    var data3Sql1 = "select * from (select (case when party.code is not null then party.code else t.shipowner end) as code,count(1) as countt from tri_tm_order_release t left join tri_md_party party on party.id = t.shipowner_id where to_char(t.insert_date+1/3, 'yyyymm') = to_char(sysdate, 'yyyymm') and t.order_type like '国际%' and t.execute_bu = 'TBU' group by (case when party.code is not null then party.code else t.shipowner end)) order by countt desc";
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
    //5.1、获取[周度发货柜量]
    //获取当前周
    var data4DateNow = new Date();
    var data4LastYear = parseInt(data4DateNow.getFullYear())-1;
    logmsg("=======data4LastYear========" + data4LastYear)
    var data4LastDayStr = data4LastYear.toString() + '1231'
    logmsg("=======data4LastDayStr========" + data4LastDayStr)
    var date4Sql1 = "select TO_CHAR(SYSDATE, 'IW') AS week_number FROM DUAL";
    var data4List1 = $.queryService.jdbcTemplate.queryForList(date4Sql1);
    logmsg("=======data4List1========" + data4List1)
    var data4Sql2 = "select * from (select to_char(orr.early_pickup_date + 1 / 3, 'yyyyww') as year_week, count(1) as countt from tri_tm_order_release orr where to_char(orr.early_pickup_date + 1 / 3, 'yyyyww') > (TO_CHAR(SYSDATE, 'yyyyww')-4) and orr.order_type like '国际%' and orr.execute_bu = 'TBU' group by to_char(orr.early_pickup_date + 1 / 3, 'yyyyww')) order by year_week"
    if (parseInt(data4List1[0].week_number) < 4) {
      var data4WeekCount = 4-parseInt(data4List1[0].week_number);
      data4Sql2 = "select * from (select to_char(orr.early_pickup_date + 1 / 3, 'yyyyww') as year_week, count(1) as countt from tri_tm_order_release orr where to_char(orr.early_pickup_date + 1 / 3, 'yyyyww') > (TO_CHAR(to_date('"+ data4LastDayStr +"', 'yyyymmdd'), 'yyyyww')-"+ data4WeekCount +") and to_char(orr.early_pickup_date + 1 / 3, 'yyyyww') <= TO_CHAR(SYSDATE, 'yyyyww') and orr.order_type like '国际%' and orr.execute_bu = 'TBU' group by to_char(orr.early_pickup_date + 1 / 3, 'yyyyww')) order by year_week"
    }
    logmsg("=======data4Sql2========" + data4Sql2)
    var data4List2 = $.queryService.jdbcTemplate.queryForList(data4Sql2);
    logmsg("=======data4List2========" + data4List2)
    var data4List = common.arrayList();
    for (var i = 0; i < data4List2.length; i++) {
      var map = common.hashMap();
      map.put('yearWeek', data4List2[i].year_week)
      map.put('countt', parseInt(data4List2[i].countt));
      data4List.add(map)
    }
    logmsg("=======data4List========" + data4List)
    var maxData4x = 1;
    for (var i = 0; i < data4List.length; i++) {
      if (maxData4x <= parseFloat(data4List[i].countt)) {
        maxData4x = data4List[i].countt;
      }
    }
    var data4PointCount2 = 0.1;
    // logmsg("=======maxData4x===1=====" + maxData4x)
    // logmsg("=======data4PointCount2=====00===" + data4PointCount2)
    if (maxData4x>0) {
      while (maxData4x > 1) {
        data4PointCount2 = data4PointCount2*10;
        maxData4x = maxData4x/10;
        // logmsg("=======maxData4x===1333=====" + maxData4x)
      }
    }
    // logmsg("=======data4PointCount2=====11===" + data4PointCount2)
    var data4seg = parseInt((Math.ceil(maxData4x*10)*data4PointCount2)/5)
    result.put("data4", data4List);
    result.put("data4Max", (Math.ceil(maxData4x*10)*data4PointCount2));
    result.put("data4seg", data4seg);

    //5.2、获取[本月发货量对比]环比数据
    var data5DateNow = new Date();
    var data5Month1 = data5DateNow.getFullYear().toString()+common.PrefixInteger((data5DateNow.getMonth()+1), 2).toString();
    var data5Year1 = data5DateNow.getFullYear().toString();
    data5DateNow.setMonth(data5DateNow.getMonth() - 12)
    var data5Month2 = data5DateNow.getFullYear().toString()+common.PrefixInteger((data5DateNow.getMonth()+1), 2).toString();
    var data5Year2 = data5DateNow.getFullYear().toString();
    logmsg("=======data5Year1========" + data5Year1)
    logmsg("=======data5Year2========" + data5Year2)
    logmsg("=======data5Month1========" + data5Month1)
    logmsg("=======data5Month2========" + data5Month2)
    var data5Sql1 = "select orr.sales_area, count(1) as countt from tri_tm_order_release orr where to_char(orr.early_pickup_date + 1 / 3, 'yyyymm') = '"+ data5Month1 +"' and orr.order_type like '国际%' and orr.execute_bu = 'TBU' group by orr.sales_area"
    var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
    logmsg("=======data5List1========" + data5List1)
    var data5Sql2 = "select orr.sales_area, count(1) as countt from tri_tm_order_release orr where to_char(orr.early_pickup_date + 1 / 3, 'yyyymm') = '"+ data5Month2 +"' and orr.order_type like '国际%' and orr.execute_bu = 'TBU' group by orr.sales_area"
    var data5List2 = $.queryService.jdbcTemplate.queryForList(data5Sql2);
    logmsg("=======data5List2========" + data5List2)
    var data5XarrList = common.arrayList();
    data5XarrList.add('EU');
    data5XarrList.add('LAC');
    data5XarrList.add('MENA');
    data5XarrList.add('APAC');
    data5XarrList.add('CHN');
    // EU,LAC,MENA,APAC,CHN
    var date5MwStr1 = data5Year1 + '年柜量';
    var date5MwStr2 = data5Year2 + '年柜量';
    var data5LiaojianCount1 = 0;
    var data5LiaojianCount2 = 0;
    var data5ZujianPower1 = 0;
    var data5ZujianPower2 = 0;
    //支架柜量
    var data5XarrList1 = common.arrayList();
    var data5XarrList2 = common.arrayList();
    var data5YarrList1 = common.arrayList();
    for (var j = 0; j < data5XarrList.length; j++) {
      var data5Flag1 = false;
      var data5Flag2 = false;
      var data5proportion = 0;//比例
      //今年数据
      for (var i = 0; i < data5List1.length; i++) {
        if (data5XarrList[j] == data5List1[i].sales_area) {
          data5Flag1 = true;
          data5XarrList1.add(parseInt(data5List1[i].countt));
          break;
        }
      }
      if (!data5Flag1) {
        data5XarrList1.add(0)
      }
      //去年同月数据
      for (var i = 0; i < data5List2.length; i++) {
        if (data5XarrList[j] == data5List2[i].sales_area) {
          data5Flag2 = true;
          data5XarrList2.add(parseInt(data5List2[i].countt));
          break;
        }
      }
      if (!data5Flag2) {
        data5XarrList2.add(0)
      }

      //计算比例
      if (data5XarrList2[j] == 0 && data5XarrList1[j] != 0) {
        data5proportion = 100
      }else if (data5XarrList2[j] != 0 && data5XarrList1[j] == 0) {
        data5proportion = -100
      }else if (data5XarrList2[j] == 0 && data5XarrList1[j] == 0) {
        data5proportion = 0
      }else {
        data5proportion = parseFloat((data5XarrList1[j]-data5XarrList2[j])/data5XarrList2[j]*100).toFixed(2)
      }
      data5YarrList1.add(data5proportion)
    }
    //计算Y轴最大值、最小值、分差值
    var maxData5x1 = 1;
    var minData5x1 = 0;
    var maxData5x2 = 100;
    var minData5x2 = -100;
    for (var i = 0; i < data5XarrList1.length; i++) {
      if (maxData5x1 <= parseFloat(data5XarrList1[i])) {
        maxData5x1 = data5XarrList1[i];
      }
    }
    for (var i = 0; i < data5XarrList2.length; i++) {
      if (maxData5x1 <= parseFloat(data5XarrList2[i])) {
        maxData5x1 = data5XarrList2[i];
      }
    }
    for (var i = 0; i < data5YarrList1.length; i++) {
      if (maxData5x2 <= parseFloat(data5YarrList1[i])) {
        maxData5x2 = data5YarrList1[i];
      }
      if (minData5x2 >= parseFloat(data5YarrList1[i])) {
        minData5x2 = data5YarrList1[i];
      }
    }

    if (maxData5x1 <= 0.5) {
      maxData5x1 = 0.5;
    }else if (maxData5x1 <= 1) {
      maxData5x1 = 1;
    }else if (maxData5x1 <= 5) {
      maxData5x1 = 5
    }else if (maxData5x1 <= 10) {
      maxData5x1 = 10
    }else {
      maxData5x1 = Math.ceil(maxData5x1/10)*10
    }
    logmsg("=======maxData5x2===1=====" + maxData5x2)
    logmsg("=======minData5x2===1=====" + minData5x2)
    maxData5x2 = maxData5x2>0 ? Math.ceil(maxData5x2/10)*10 : Math.floor(maxData5x2/10)*10;
    minData5x2 = minData5x2>0 ? Math.floor(minData5x2/10)*10 : Math.ceil(minData5x2/10)*10;
    logmsg("=======maxData5x2===2=====" + maxData5x2)
    logmsg("=======minData5x2===2=====" + minData5x2)
    var data5x2 = maxData5x2-minData5x2;
    logmsg("=======data5x2========" + data5x2)

    var data5seg1 = maxData5x1/5
    var data5seg2 = data5x2/5
    logmsg("=======data5seg2========" + data5seg2)
    result.put("data5XarrList1", data5XarrList1);
    result.put("data5XarrList2", data5XarrList2);
    result.put("data5YarrList1", data5YarrList1);
    result.put("data5Max1", maxData5x1);
    result.put("data5Max2", maxData5x2);
    result.put("data5Min2", minData5x2);
    result.put("data5seg1", data5seg1);
    result.put("data5seg2", data5seg2);
    result.put("date5MwStr1", date5MwStr1);
    result.put("date5MwStr2", date5MwStr2);



    //6、获取[当年度各招标方式发货MW和占比]
    var data6Sql1 = "select * from (select c1.label, sum(orr.power) as power, count(1) as countt from tri_tm_order_release orr left join tri_choice c1 on c1.value = orr.quotation_form and c1.category = 'quotation_form' where to_char(orr.insert_date + 1 / 3, 'yyyy') = to_char(sysdate, 'yyyy')  and orr.order_type like '国际%'  and orr.execute_bu = 'CMBU' group by c1.label) order by power desc"
    var data6List1 = $.queryService.jdbcTemplate.queryForList(data6Sql1);
    logmsg("=======data6List1========" + data6List1)
    var data6List = common.arrayList();
    var data6count = 5;
    var data6qita = 0;
    var data6sum = 0;
    for (var i = 0; i < data6List1.length; i++) {
      data6sum = data6sum + parseInt(data6List1[i].countt);
      if (!common.isNullOrEmpty(data6List1[i].label) && data6List1[i].label!='undefined' && data6count > 0) {
        var map = common.hashMap();
        map.put("label", data6List1[i].label);
        map.put("countt", parseInt(data6List1[i].countt));
        map.put("proportion",0);
        data6List.add(map)
      }else {
        data6qita = data6qita + parseInt(data6List1[i].countt);
      }
      data6count--;
    }
    var map = common.hashMap();
    map.put('label', '其他')
    map.put('countt', parseInt(data6qita));
    map.put("proportion",0);
    data6List.add(map)
    logmsg("=======data6List========" + data6List)
    var maxData6x = 1;
    if (data6sum != 0) {
      for (var i = 0; i < data6List.length; i++) {
        data6List[i].put("proportion", parseFloat(data6List[i].countt/data6sum*100).toFixed(2));
        if (maxData6x <= parseFloat(data6List[i].countt)) {
          maxData6x = data6List[i].countt;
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
    var data7DateNow = new Date();
    var data7Month1 = data7DateNow.getFullYear().toString()+common.PrefixInteger((data7DateNow.getMonth()+1), 2).toString();
    logmsg("=======data7Month1========" + data7Month1)
    var data7Sql1 = "select * from (select t.rate_item,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.cost > 0 and t.currency = 'RMB' and t.cost_classification <> 'basic' and a.order_type like '国际%' and a.execute_bu = 'TBU' group by t.rate_item) order by cost_sum desc"
    var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
    logmsg("=======data7List1========" + data7List1)
    // var data7Sql2 = "select * from (select t.rate_item,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.currency = 'USD' and t.cost_classification <> 'basic' and a.order_type like '国际%' and a.execute_bu = 'TBU' group by t.rate_item) order by cost_sum desc"
    // var data7List2 = $.queryService.jdbcTemplate.queryForList(data7Sql2);
    // logmsg("=======data7List2========" + data7List2)
    var data7Sql3 = "select nvl(sum(t.cost), 0) as rmb_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.cost > 0 and t.currency = 'RMB' and a.order_type like '国际%' and a.execute_bu = 'TBU'"
    var data7List3 = $.queryService.jdbcTemplate.queryForList(data7Sql3);
    logmsg("=======data7List3========" + data7List3)
    // var data7Sql4 = "select nvl(sum(t.cost), 0) as usd_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.currency = 'USD' and a.order_type like '国际%' and a.execute_bu = 'TBU'"
    // var data7List4 = $.queryService.jdbcTemplate.queryForList(data7Sql4);
    // logmsg("=======data7List4========" + data7List4)
    var data7RmbSum = data7List3[0].rmb_sum;
    // var data7UsdSum = data7List4[0].usd_sum;

    var data7RmbList = common.arrayList();
    var data7count = 5;
    var data7qita = 0
    for (var i = 0; i < data7List1.length; i++) {
      if (!common.isNullOrEmpty(data7List1[i].rate_item) && data7List1[i].rate_item!='undefined' && data7count > 0) {
        var map = common.hashMap();
        map.put("rate_item", data7List1[i].rate_item);
        map.put("cost", parseFloat(data7List1[i].cost_sum/10000).toFixed(4));
        if (data7RmbSum == 0 || common.isNullOrEmpty(data7RmbSum)) {
          map.put("proportion",100);
        }else {
          map.put("proportion",parseFloat(data7List1[i].cost_sum/data7RmbSum*100).toFixed(2));
        }
        data7RmbList.add(map)
      }else {
        data7qita = data7qita + ((data7List1[i].cost_sum/10)*10);
      }
      data7count--;
    }
    var map = common.hashMap();
    map.put('rate_item', '其他')
    if (data7qita == 0) {
      map.put('cost', 0);
    }else {
      map.put('cost', (parseFloat(data7qita/10000).toFixed(4)));
    }
    if (data7RmbSum == 0 || common.isNullOrEmpty(data7RmbSum)) {
      map.put("proportion",100);
    }else {
      map.put("proportion",parseFloat(data7qita/data7RmbSum*100).toFixed(2));
    }
    data7RmbList.add(map)
    logmsg("=======data7RmbList========" + data7RmbList)
    var maxData7x1 = 0;
    var maxData7x2 = 0;
    for (var i = 0; i < data7RmbList.length; i++) {
      if (maxData7x1 <= parseFloat(data7RmbList[i].cost)) {
        maxData7x1 = data7RmbList[i].cost;
      }
      if (maxData7x2 <= parseFloat(data7RmbList[i].proportion)) {
        maxData7x2 = data7RmbList[i].proportion;
      }
    }
    if (maxData7x1 <= 0.5) {
      maxData7x1 = 0.5;
    }else if (maxData7x1 <= 1) {
      maxData7x1 = 1;
    }else if (maxData7x1 <= 5) {
      maxData7x1 = 5
    }else if (maxData7x1 <= 10) {
      maxData7x1 = 10
    }else {
      maxData7x1 = Math.ceil(maxData7x1/10)*10
    }

    if (maxData7x2 <= 0.5) {
      maxData7x2 = 0.5;
    }else if (maxData7x2 <= 1) {
      maxData7x2 = 1;
    }else if (maxData7x2 <= 5) {
      maxData7x2 = 5
    }else if (maxData7x2 <= 10) {
      maxData7x2 = 10
    }else {
      maxData7x2 = Math.ceil(maxData7x2/10)*10
    }
    var data7seg1 = maxData7x1/5
    var data7seg2 = maxData7x2/5
    result.put("data7Rmb", data7RmbList);
    result.put("data7Max1", maxData7x1);
    result.put("data7Max2", maxData7x2);
    result.put("data7seg1", data7seg1);
    result.put("data7seg2", data7seg2);

    //8、获取[各承运商异常费用总金额和占比]
    var data8DateNow = new Date();
    var data8Month1 = data8DateNow.getFullYear().toString()+common.PrefixInteger((data8DateNow.getMonth()+1), 2).toString();
    logmsg("=======data8Month1========" + data8Month1)
    var data8Sql1 = "select * from (select a.carrier,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data8Month1 +"' and t.cost > 0 and t.currency = 'RMB' and t.cost_classification <> 'basic' and a.order_type like '国际%' and a.execute_bu = 'TBU' group by a.carrier) order by cost_sum desc"
    var data8List1 = $.queryService.jdbcTemplate.queryForList(data8Sql1);
    logmsg("=======data8List1========" + data8List1)
    var data8Sql3 = "select a.carrier,nvl(sum(t.cost), 0) as rmb_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data8Month1 +"' and t.cost > 0 and t.currency = 'RMB' and a.order_type like '国际%' and a.execute_bu = 'TBU' group by a.carrier"
    var data8List3 = $.queryService.jdbcTemplate.queryForList(data8Sql3);
    logmsg("=======data8List3========" + data8List3)
    var data8RmbList = common.arrayList();
    var data8count = 5;
    var data8qita = 0
    var data8qitaSum = 0
    var data8CarrierMap = common.hashMap();
    for (var i = 0; i < data8List1.length; i++) {
      if (!common.isNullOrEmpty(data8List1[i].carrier) && data8List1[i].carrier!='undefined' && data8count > 0) {
        var data8RmbFlag = true;
        for (var j = 0; j < data8List3.length; j++) {
          if (data8List1[i].carrier == data8List3[j].carrier) {
            data8RmbFlag = false;
            var map = common.hashMap();
            map.put("carrier", data8List1[i].carrier);
            map.put("cost", parseFloat(data8List1[i].cost_sum/10000).toFixed(4));
            if (data8List3[j].rmb_sum == 0 || common.isNullOrEmpty(data8List3[j].rmb_sum)) {
              map.put("proportion",100);
            }else {
              map.put("proportion",parseFloat(data8List1[i].cost_sum/data8List3[j].rmb_sum*100).toFixed(2));
            }
            data8RmbList.add(map)
          }
        }
        if (data8RmbFlag) {
          var map = common.hashMap();
          map.put("carrier", data8List1[i].carrier);
          map.put("cost", parseFloat(data8List1[i].cost_sum/10000).toFixed(4));
          map.put("proportion",100);
          data8RmbList.add(map)
        }
        data8CarrierMap.put(data8List1[i].carrier, 1);
      }else {
        data8qita = data8qita + ((data8List1[i].cost_sum/10)*10);
      }
      data8count--;
    }
    for (var i = 0; i < data8List3.length; i++) {
      if (!data8CarrierMap[data8List3[i].carrier]) {
        data8qitaSum = data8qitaSum + ((data8List3[i].cost_sum/10)*10);
      }
    }
    var map = common.hashMap();
    map.put('carrier', '其他')
    if (data8qita == 0) {
      map.put('cost', 0);
    }else {
      map.put('cost', (parseFloat(data8qita/10000).toFixed(4)));
    }
    if (data8qitaSum == 0 || common.isNullOrEmpty(data8qitaSum)) {
      map.put("proportion",100);
    }else {
      map.put("proportion",parseFloat(data8qita/data8qitaSum*100).toFixed(2));
    }
    data8RmbList.add(map)
    logmsg("=======data8RmbList========" + data8RmbList)
    var maxData8x1 = 0;
    var maxData8x2 = 0;
    for (var i = 0; i < data8RmbList.length; i++) {
      if (maxData8x1 <= parseFloat(data8RmbList[i].cost)) {
        maxData8x1 = data8RmbList[i].cost;
      }
      if (maxData8x2 <= parseFloat(data8RmbList[i].proportion)) {
        maxData8x2 = data8RmbList[i].proportion;
      }
    }
    if (maxData8x1 <= 0.5) {
      maxData8x1 = 0.5;
    }else if (maxData8x1 <= 1) {
      maxData8x1 = 1;
    }else if (maxData8x1 <= 5) {
      maxData8x1 = 5
    }else if (maxData8x1 <= 10) {
      maxData8x1 = 10
    }else {
      maxData8x1 = Math.ceil(maxData8x1/10)*10
    }

    if (maxData8x2 <= 0.5) {
      maxData8x2 = 0.5;
    }else if (maxData8x2 <= 1) {
      maxData8x2 = 1;
    }else if (maxData8x2 <= 5) {
      maxData8x2 = 5
    }else if (maxData8x2 <= 10) {
      maxData8x2 = 10
    }else {
      maxData8x2 = Math.ceil(maxData8x2/10)*10
    }
    var data8seg1 = maxData8x1/5
    var data8seg2 = maxData8x2/5
    result.put("data8Rmb", data8RmbList);
    result.put("data8Max1", maxData8x1);
    result.put("data8Max2", maxData8x2);
    result.put("data8seg1", data8seg1);
    result.put("data8seg2", data8seg2);

    result.put("status","0");
    result.put("msg","success");
  } catch (e) {
    logmsg("=======e========" + e)
    result.put("status","1");
    result.put("msg",e);
  } finally {
    logmsg("=======result=======" + common.toJson(result))
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(result))
  }
  logmsg("=======getTbuOverseaKanbanData=======结束========")
}
httpHandlers.getTbuOverseaKanbanData.path = '/app/getTbuOverseaKanbanData'

//看板获取数据接口-TBU国内
httpHandlers.getTbuInladKanbanData = function ($, httpRequest, httpResponse) {
  logmsg("=======getTbuInladKanbanData=======开始========")
  var userTenant = $.getUser().getTenant();
  var userName = $.userName;
  logmsg("=========userTenant=======" + userTenant);
  logmsg("=========userName=======" + userName);
  var result = common.hashMap();

  try {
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
  logmsg("=======getTbuInladKanbanData=======结束========")
}
httpHandlers.getTbuInladKanbanData.path = '/app/getTbuInladKanbanData'

//看板获取数据接口-MMBU国内
httpHandlers.getMmbuInladKanbanData = function ($, httpRequest, httpResponse) {
  logmsg("=======getMmbuInladKanbanData=======开始========")
  var userTenant = $.getUser().getTenant();
  var userName = $.userName;
  logmsg("=========userTenant=======" + userTenant);
  logmsg("=========userName=======" + userName);
  var result = common.hashMap();

  try {
    //1、获取全年累计柜量及当月柜量信息
    var data1Sql1 = "select count(1) as countt from tri_tm_shipment orr where to_char(orr.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and orr.execute_bu = 'MMBU'";
    var data1List1 = $.queryService.jdbcTemplate.queryForList(data1Sql1);
    var data1Sql2 = "select count(1) as countt from tri_tm_shipment orr where to_char(orr.insert_date+1/3, 'yyyymm') = to_char(sysdate, 'yyyymm') and orr.execute_bu = 'MMBU'";
    var data1List2 = $.queryService.jdbcTemplate.queryForList(data1Sql2);
    var yearCount = 0;
    if (data1List1.length > 0) {
      if (!common.isNullOrEmpty(data1List1[0].countt) && data1List1[0].countt != 0) {
        yearCount = parseInt(data1List1[0].countt)
      }
    }

    var monthCount = 0;
    var monthNow = '当月车次';
    if (data1List2.length > 0) {
      if (!common.isNullOrEmpty(data1List2[0].countt) && data1List2[0].countt != 0) {
        monthCount = parseInt(data1List2[0].countt)
      }
    }

    var dateNow = new Date();
    var monthNow = dateNow.getFullYear().toString()+'年'+(dateNow.getMonth()+1).toString()+'月车次';

    var data1Map = common.hashMap();
    data1Map.put("yearCount", yearCount);
    data1Map.put("monthNow", monthNow);
    data1Map.put("monthCount", monthCount);
    result.put("data1", data1Map);

    //2、获取[当年度各发货城市车次和占比]情况
    var data2Sql1 = "select * from (select loc.city,count(1) as countt from tri_tm_shipment t left join tri_md_location loc on loc.id = t.source_location_id where loc.city is not null and to_char(t.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and t.execute_bu = 'MMBU' group by loc.city) order by countt desc";
    var data2List1 = $.queryService.jdbcTemplate.queryForList(data2Sql1);
    logmsg("=======data2List1========" + data2List1)
    var data2List = common.arrayList();
    var data2count = 6;
    var data2qita = 0;
    for (var i = 0; i < data2List1.length; i++) {
      if (!common.isNullOrEmpty(data2List1[i].city) && data2List1[i].city!='undefined' && data2count > 0) {
        var map = common.hashMap();
        map.put('city', data2List1[i].city)
        map.put('count', parseInt(data2List1[i].countt))
        data2List.add(map);
      }else {
        data2qita = data2qita + parseInt(data2List1[i].countt);
      }
      data2count--
    }
    if (data2qita != 0) {
      var map = common.hashMap();
      map.put('city', '其他')
      map.put('count', parseInt(data2qita));
      data2List.add(map)
    }
    result.put("data2", data2List);

    //3、获取[当年度各承运商车次和占比]情况
    var data3Sql1 = "select * from (select t.carrier,count(1) as countt from tri_tm_shipment t where t.carrier is not null and to_char(t.insert_date+1/3, 'yyyy') = to_char(sysdate, 'yyyy') and t.execute_bu = 'MMBU' group by t.carrier) order by countt desc";
    var data3List1 = $.queryService.jdbcTemplate.queryForList(data3Sql1);
    logmsg("=======data3List1========" + data3List1)
    var data3List = common.arrayList();
    var data3count = 6;
    var data3qita = 0;
    for (var i = 0; i < data3List1.length; i++) {
      if (!common.isNullOrEmpty(data3List1[i].carrier) && data3List1[i].carrier!='undefined' && data3count > 0) {
        var map = common.hashMap();
        map.put('carrier', data3List1[i].carrier)
        map.put('count', parseInt(data3List1[i].countt))
        data3List.add(map);
      }else {
        data3qita = data3qita + parseInt(data3List1[i].countt);
      }
      data3count--;
    }
    if (data3qita != 0) {
      var map = common.hashMap();
      map.put('carrier', '其他')
      map.put('count', parseInt(data3qita));
      data3List.add(map)
    }
    result.put("data3", data3List);

    //4、地图
    var data4Sql1 = "select loc1.city as sour_city, d1.longitude as sour_lon, d1.latitude as sour_lat, loc2.city as dest_city, d2.longitude as dest_lon, d2.latitude as dest_lat, count(1) as countt from tri_tm_shipment t left join tri_md_location loc1 on to_char(loc1.id) = t.source_location_id left join tri_md_location loc2 on to_char(loc2.id) = t.dest_location_id left join tri_md_logwire_division d1 on d1.name = loc1.city left join tri_md_logwire_division d2 on d2.name = loc2.city where loc1.city <> loc2.city and d1.longitude is not null and d1.latitude is not null and d2.longitude is not null and d2.latitude is not null and to_char(t.insert_date + 1 / 3, 'yyyymm') = to_char(sysdate, 'yyyymm') and t.execute_bu = 'MMBU' group by loc1.city, d1.longitude, d1.latitude, loc2.city, d2.longitude, d2.latitude"
    var data4List1 = $.queryService.jdbcTemplate.queryForList(data4Sql1);
    logmsg("=======data4List1========" + data4List1)
    var latLonMap = common.hashMap();//城市+经纬度基础数据
    var data4Series1 = common.arrayList();
    var data4Series2Map = common.hashMap();
    for (var i = 0; i < data4List1.length; i++) {
      //地图点经纬度数据
      var data4list11 = common.arrayList();
      data4list11.add(data4List1[i].sour_lon);
      data4list11.add(data4List1[i].sour_lat);
      latLonMap.put(data4List1[i].sour_city, data4list11);
      var data4list12 = common.arrayList();
      data4list12.add(data4List1[i].dest_lon);
      data4list12.add(data4List1[i].dest_lat);
      latLonMap.put(data4List1[i].dest_city, data4list12);

      //绘制地图线路数据
      var data4map21 = common.hashMap();
      var data4list21 = common.arrayList();
      data4list21.add(data4list11);
      data4list21.add(data4list12);
      data4map21.put("fromName", data4List1[i].sour_city);
      data4map21.put("toName", data4List1[i].dest_city);
      data4map21.put("coords", data4list21);
      data4Series1.add(data4map21);

      //处理各个城市点的车次数数据(发货+收货)
      if (!data4Series2Map[data4List1[i].sour_city]) {
        var map = common.hashMap();
        map.put("dispatch", parseInt(data4List1[i].countt));
        map.put("receipt", 0);
        map.put("all", parseInt(data4List1[i].countt));
        data4Series2Map.put(data4List1[i].sour_city, map);
      }else {
        var dispatchCount = data4Series2Map.get(data4List1[i].sour_city).get("dispatch");
        data4Series2Map.get(data4List1[i].sour_city).put("dispatch", dispatchCount + parseInt(data4List1[i].countt));
        var allCount = data4Series2Map.get(data4List1[i].sour_city).get("all");
        data4Series2Map.get(data4List1[i].sour_city).put("all", allCount + parseInt(data4List1[i].countt));
      }

      if (!data4Series2Map[data4List1[i].dest_city]) {
        var map = common.hashMap();
        map.put("dispatch", 0);
        map.put("receipt", parseInt(data4List1[i].countt));
        map.put("all", parseInt(data4List1[i].countt));
        data4Series2Map.put(data4List1[i].dest_city, map);
      }else {
        var dispatchCount = data4Series2Map.get(data4List1[i].dest_city).get("receipt");
        data4Series2Map.get(data4List1[i].dest_city).put("receipt", dispatchCount + parseInt(data4List1[i].countt))
        var allCount = data4Series2Map.get(data4List1[i].dest_city).get("all");
        data4Series2Map.get(data4List1[i].dest_city).put("all", allCount + parseInt(data4List1[i].countt));
      }
    }
    //整理各个城市点的数据
    logmsg("=======data4Series2Map========" + data4Series2Map)
    var data4Series2 = common.arrayList();
    for (var key in data4Series2Map) {
      var map = common.hashMap();
      map.put("name", key);
      var list = common.arrayList();
      list.add(latLonMap.get(key)[0]);
      list.add(latLonMap.get(key)[1]);
      list.add(data4Series2Map.get(key).get("all"));
      list.add(data4Series2Map.get(key).get("dispatch"));
      list.add(data4Series2Map.get(key).get("receipt"));
      map.put("value", list);
      data4Series2.add(map);
    }
    result.put("data4Series1", data4Series1);
    result.put("data4Series2", data4Series2);

    //5、获取[月度发货量和车次]数据
    var data5DateNow = new Date();
    var data5DateYearNow = data5DateNow.getFullYear().toString();
    var data5DateMonthNow = parseInt(data5DateNow.getMonth()+1);
    logmsg("=======data5DateMonthNow========" + data5DateMonthNow)
    var data5DateMonthList = common.arrayList();//获取本年度月份列表
    for (var i = 0; i < data5DateMonthNow; i++) {
      data5DateMonthList.add(common.PrefixInteger(i+1, 2).toString())
    }
    var data5Sql1 = "select * from (select to_char(orr.insert_date + 1 / 3, 'yyyymm') as month1, to_char(orr.insert_date + 1 / 3, 'mm') as month2,nvl(sum(orr.total_base_cost), 0) as cost_sum,count(1) as countt from tri_tm_shipment orr where to_char(orr.insert_date + 1 / 3, 'yyyy') = to_char(sysdate, 'yyyy') and orr.execute_bu = 'MMBU' group by to_char(orr.insert_date + 1 / 3, 'yyyymm'),to_char(orr.insert_date + 1 / 3, 'mm')) order by month1"
    var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
    logmsg("=======data5List1========" + data5List1)
    var data5MapByMonth = common.hashMap();
    for (var i = 0; i < data5List1.length; i++) {
      if (!data5MapByMonth[data5List1[i].month2]) {
        var map = common.hashMap();
        map.put("count", parseInt(data5List1[i].countt))
        map.put("cost_sum", parseFloat(data5List1[i].cost_sum/10000).toFixed(2))
        data5MapByMonth.put(data5List1[i].month2, map);
      }else {
        data5MapByMonth.get(data5List1[i].month2).put("count", parseInt(data5List1[i].countt));
        data5MapByMonth.get(data5List1[i].month2).put("cost_sum", parseFloat(data5List1[i].cost_sum/10000).toFixed(2));
      }
    }
    var data5List = common.arrayList();
    for (var i = 0; i < data5DateMonthList.length; i++) {
      logmsg("=======data5DateMonthList[i]========" + data5DateMonthList[i])
      var map = common.hashMap();
      map.put("month", parseInt(data5DateMonthList[i])+'月')
      map.put("count", 0)
      map.put("cost_sum", 0)
      if (data5MapByMonth[data5DateMonthList[i]]) {
        map.put("count", data5MapByMonth[data5DateMonthList[i]].get("count"))
        map.put("cost_sum", data5MapByMonth[data5DateMonthList[i]].get("cost_sum"))
      }
      data5List.add(map)
    }
    var maxData5x1 = 0;
    var maxData5x2 = 0;
    for (var i = 0; i < data5List.length; i++) {
      if (maxData5x1 <= parseFloat(data5List[i].count)) {
        maxData5x1 = data5List[i].count;
      }
      if (maxData5x2 <= parseFloat(data5List[i].cost_sum)) {
        maxData5x2 = data5List[i].cost_sum;
      }
    }

    if (maxData5x1 <= 0.05) {
      maxData5x1 = 0.05;
    }else if (maxData5x1 <= 0.1) {
      maxData5x1 = 0.1;
    }else if (maxData5x1 <= 0.5) {
      maxData5x1 = 0.5;
    }else if (maxData5x1 <= 1) {
      maxData5x1 = 1;
    }else if (maxData5x1 <= 5) {
      maxData5x1 = 5
    }else if (maxData5x1 <= 10) {
      maxData5x1 = 10
    }else {
      maxData5x1 = Math.ceil(maxData5x1/10)*10
    }

    if (maxData5x2 <= 0.5) {
      maxData5x2 = 0.5;
    }else if (maxData5x2 <= 1) {
      maxData5x2 = 1;
    }else if (maxData5x2 <= 5) {
      maxData5x2 = 5
    }else if (maxData5x2 <= 10) {
      maxData5x2 = 10
    }else {
      maxData5x2 = Math.ceil(maxData5x2/10)*10
    }
    var data5seg1 = maxData5x1/5
    var data5seg2 = maxData5x2/5
    result.put("data5List", data5List);
    result.put("data5Max1", maxData5x1);
    result.put("data5Max2", maxData5x2);
    result.put("data5seg1", data5seg1);
    result.put("data5seg2", data5seg2);

    //6、获取[月度提货及时率]
    var data6DateNow = new Date();
    var data6DateYearNow = data6DateNow.getFullYear().toString();
    var data6DateMonthNow = parseInt(data6DateNow.getMonth()+1);
    logmsg("=======data6DateMonthNow========" + data6DateMonthNow)
    var data6DateMonthList = common.arrayList();//获取本年度月份列表
    for (var i = 5; i >= 0; i--) {
      var data6DateNow = new Date();
      data6DateNow.setMonth(data6DateNow.getMonth() - i)
      data6DateMonthList.add(data6DateNow.getFullYear().toString()+common.PrefixInteger((data6DateNow.getMonth()+1), 2).toString())
    }
    logmsg("=======data6DateMonthList========" + data6DateMonthList)
    var data6Sql1 = "select * from (select to_char(t.early_pickup_date + 1/3, 'yyyymm') as month1, to_char(t.early_pickup_date + 1 / 3, 'mm') as month2, count(1) as count1, sum(case when t.local_atd<=t.early_pickup_date then 1 else 0 end) as count2 from tri_tm_shipment t where t.early_pickup_date > sysdate-1/3-200 and t.execute_bu = 'MMBU' group by to_char(t.early_pickup_date + 1 / 3, 'yyyymm'),to_char(t.early_pickup_date + 1 / 3, 'mm')) order by month1"
    var data6List1 = $.queryService.jdbcTemplate.queryForList(data6Sql1);
    logmsg("=======data6List1========" + data6List1)
    var data6List = common.arrayList();
    var data6Map = common.hashMap();
    for (var i = 0; i < data6List1.length; i++) {
      if (!data6Map[data6List1[i].month1]) {
        var map = common.hashMap();
        map.put("count", data6List1[i].count2)
        map.put("proportion", parseFloat(data6List1[i].count2/data6List1[i].count1*100).toFixed(2));
        data6Map.put(data6List1[i].month1, map);
      }
    }
    for (var i = 0; i < data6DateMonthList.length; i++) {
      var map = common.hashMap();
      map.put("month", data6DateMonthList[i]);
      map.put("count", 0);
      map.put("proportion", 100);
      if (data6Map[data6DateMonthList[i]]) {
        map.put("count", data6Map.get(data6DateMonthList[i]).get("count"));
        map.put("proportion", data6Map.get(data6DateMonthList[i]).get("proportion"));
      }
      data6List.add(map);
    }
    logmsg("=======data6List========" + data6List)
    var maxData6x = 1;
    for (var i = 0; i < data6List.length; i++) {
      if (maxData6x <= parseInt(data6List[i].count)) {
        maxData6x = data6List[i].count;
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

    //7、获取[年度异常费用项总金额和占比]
    var data7DateNow = new Date();
    var data7Month1 = data7DateNow.getFullYear().toString()+common.PrefixInteger((data7DateNow.getMonth()+1), 2).toString();
    logmsg("=======data7Month1========" + data7Month1)
    var data7Sql1 = "select * from (select t.rate_item,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyy') = to_char(sysdate, 'yyyy') and t.cost > 0 and t.currency = 'RMB' and t.cost_classification <> 'basic' and a.execute_bu = 'MMBU' group by t.rate_item) order by cost_sum desc"
    var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
    logmsg("=======data7List1========" + data7List1)
    // var data7Sql2 = "select * from (select t.rate_item,nvl(sum(t.cost), 0) as cost_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.currency = 'USD' and t.cost_classification <> 'basic' and a.order_type like '国内%' and a.execute_bu = 'CMBU' group by t.rate_item) order by cost_sum desc"
    // var data7List2 = $.queryService.jdbcTemplate.queryForList(data7Sql2);
    // logmsg("=======data7List2========" + data7List2)
    var data7Sql3 = "select nvl(sum(t.cost), 0) as rmb_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyy') = to_char(sysdate, 'yyyy') and t.cost > 0 and t.currency = 'RMB' and a.execute_bu = 'MMBU'"
    var data7List3 = $.queryService.jdbcTemplate.queryForList(data7Sql3);
    logmsg("=======data7List3========" + data7List3)
    // var data7Sql4 = "select nvl(sum(t.cost), 0) as usd_sum from tri_tm_checkbook_line t left join tri_tm_checkbook a on t.checkbook_no = a.checkbook_no where to_char(t.insert_date + 1 / 3, 'yyyymm') = '"+ data7Month1 +"' and t.currency = 'USD' and a.order_type like '国内%' and a.execute_bu = 'CMBU'"
    // var data7List4 = $.queryService.jdbcTemplate.queryForList(data7Sql4);
    // logmsg("=======data7List4========" + data7List4)
    var data7RmbSum = data7List3[0].rmb_sum;
    // var data7UsdSum = data7List4[0].usd_sum;

    var data7RmbList = common.arrayList();
    var data7count = 5;
    var data7qita = 0
    for (var i = 0; i < data7List1.length; i++) {
      if (!common.isNullOrEmpty(data7List1[i].rate_item) && data7List1[i].rate_item!='undefined' && data7count > 0) {
        var map = common.hashMap();
        map.put("rate_item", data7List1[i].rate_item);
        map.put("cost", parseFloat(data7List1[i].cost_sum/10000).toFixed(4));
        if (data7RmbSum == 0 || common.isNullOrEmpty(data7RmbSum)) {
          map.put("proportion",100);
        }else {
          map.put("proportion",parseFloat(data7List1[i].cost_sum/data7RmbSum*100).toFixed(2));
        }
        data7RmbList.add(map)
      }else {
        data7qita = data7qita + ((data7List1[i].cost_sum/10)*10);
      }
      data7count--;
    }
    var map = common.hashMap();
    map.put('rate_item', '其他')
    if (data7qita == 0) {
      map.put('cost', 0);
    }else {
      map.put('cost', (parseFloat(data7qita/10000).toFixed(4)));
    }
    if (data7RmbSum == 0 || common.isNullOrEmpty(data7RmbSum)) {
      map.put("proportion",100);
    }else {
      map.put("proportion",parseFloat(data7qita/data7RmbSum*100).toFixed(2));
    }
    data7RmbList.add(map)
    logmsg("=======data7RmbList========" + data7RmbList)
    var maxData7x1 = 0;
    var maxData7x2 = 0;
    for (var i = 0; i < data7RmbList.length; i++) {
      if (maxData7x1 <= parseFloat(data7RmbList[i].cost)) {
        maxData7x1 = data7RmbList[i].cost;
      }
      if (maxData7x2 <= parseFloat(data7RmbList[i].proportion)) {
        maxData7x2 = data7RmbList[i].proportion;
      }
    }
    if (maxData7x1 <= 0.5) {
      maxData7x1 = 0.5;
    }else if (maxData7x1 <= 1) {
      maxData7x1 = 1;
    }else if (maxData7x1 <= 5) {
      maxData7x1 = 5
    }else if (maxData7x1 <= 10) {
      maxData7x1 = 10
    }else {
      maxData7x1 = Math.ceil(maxData7x1/10)*10
    }

    if (maxData7x2 <= 0.5) {
      maxData7x2 = 0.5;
    }else if (maxData7x2 <= 1) {
      maxData7x2 = 1;
    }else if (maxData7x2 <= 5) {
      maxData7x2 = 5
    }else if (maxData7x2 <= 10) {
      maxData7x2 = 10
    }else {
      maxData7x2 = Math.ceil(maxData7x2/10)*10
    }
    var data7seg1 = maxData7x1/5
    var data7seg2 = maxData7x2/5
    result.put("data7Rmb", data7RmbList);
    result.put("data7Max1", maxData7x1);
    result.put("data7Max2", maxData7x2);
    result.put("data7seg1", data7seg1);
    result.put("data7seg2", data7seg2);

    //8、获取[各承运商异常费用总金额和占比]
    var data8DateNow = new Date();
    var data8DateYearNow = data8DateNow.getFullYear().toString();
    var data8DateMonthNow = parseInt(data8DateNow.getMonth()+1);
    logmsg("=======data8DateMonthNow========" + data8DateMonthNow)
    var data8DateMonthList = common.arrayList();//获取本年度月份列表
    for (var i = 5; i >= 0; i--) {
      var data8DateNow = new Date();
      data8DateNow.setMonth(data8DateNow.getMonth() - i)
      data8DateMonthList.add(data8DateNow.getFullYear().toString()+common.PrefixInteger((data8DateNow.getMonth()+1), 2).toString())
    }
    logmsg("=======data8DateMonthList========" + data8DateMonthList)
    var data8Sql1 = "select * from (select to_char(t.early_pickup_date + 1 / 3, 'yyyymm') as month1,to_char(t.early_pickup_date + 1 / 3, 'mm') as month2, sum(case when xlane.valid_days is null then 0 when (t.customer_sign_time is null or t.local_atd is null) and t.local_ata is null then 0  when (t.customer_sign_time is not null and t.local_atd is not null and TRUNC(EXTRACT(DAY FROM (t.customer_sign_time - t.local_atd))) > xlane.valid_days) then 0 when ((t.customer_sign_time is null or t.local_atd is null) and t.local_ata is not null and TRUNC(EXTRACT(DAY FROM (t.local_ata - t.early_pickup_date))) > xlane.valid_days) then 0 else 1 end) as count2, count(1) as count1 from tri_tm_shipment t left join tri_md_location loc1 on loc1.id = t.source_location_id left join tri_md_location loc2 on loc2.id = t.dest_location_id left join tri_md_x_lane xlane on xlane.source_location_city = loc1.city and xlane.dest_location_city = loc2.city where t.early_pickup_date > sysdate - 1 / 3 - 200 and t.execute_bu = 'MMBU' group by to_char(t.early_pickup_date + 1 / 3, 'yyyymm'),to_char(t.early_pickup_date + 1 / 3, 'mm')) order by month1"
    var data8List1 = $.queryService.jdbcTemplate.queryForList(data8Sql1);
    logmsg("=======data8List1========" + data8List1)
    var data8List = common.arrayList();
    var data8Map = common.hashMap();
    for (var i = 0; i < data8List1.length; i++) {
      if (!data8Map[data8List1[i].month1]) {
        var map = common.hashMap();
        map.put("count", data8List1[i].count2)
        map.put("proportion", parseFloat(data8List1[i].count2/data8List1[i].count1*100).toFixed(2));
        data8Map.put(data8List1[i].month1, map);
      }
    }
    for (var i = 0; i < data8DateMonthList.length; i++) {
      var map = common.hashMap();
      map.put("month", data8DateMonthList[i]);
      map.put("count", 0);
      map.put("proportion", 100);
      if (data8Map[data8DateMonthList[i]]) {
        map.put("count", data8Map.get(data8DateMonthList[i]).get("count"));
        map.put("proportion", data8Map.get(data8DateMonthList[i]).get("proportion"));
      }
      data8List.add(map);
    }
    logmsg("=======data8List========" + data8List)
    var maxData8x = 1;
    for (var i = 0; i < data8List.length; i++) {
      if (maxData8x <= parseInt(data8List[i].count)) {
        maxData8x = data8List[i].count;
      }
    }
    var data8PointCount2 = 0.1;
    // logmsg("=======maxData8x===1=====" + maxData8x)
    // logmsg("=======data8PointCount2=====00===" + data8PointCount2)
    if (maxData8x>0) {
      while (maxData8x > 1) {
        data8PointCount2 = data8PointCount2*10;
        maxData8x = maxData8x/10;
        // logmsg("=======maxData8x===1333=====" + maxData8x)
      }
    }
    // logmsg("=======data8PointCount2=====11===" + data8PointCount2)
    var data8seg = parseInt((Math.ceil(maxData8x*10)*data8PointCount2)/5)
    result.put("data8", data8List);
    result.put("data8Max", (Math.ceil(maxData8x*10)*data8PointCount2));
    result.put("data8seg", data8seg);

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
  logmsg("=======getMmbuInladKanbanData=======结束========")
}
httpHandlers.getMmbuInladKanbanData.path = '/app/getMmbuInladKanbanData'

//看板--用户年度总结
httpHandlers.getAnnualKanbanData = function ($, httpRequest, httpResponse) {
  logmsg("=======getAnnualKanbanData=======开始========")
  // var userTenant = $.getUser().getTenant();
  // var userName = $.userName;
  // logmsg("=========userTenant=======" + userTenant);
  // logmsg("=========userName=======" + userName);
  logmsg("=======getAnnualKanbanData=======开始========")

  var userTenant = $.getUser().getTenant();

  logmsg("=========userTenant=======" + userTenant);

  // 先尝试从URL参数中获取userName
  var userName = httpRequest.getParameter("userName");

  logmsg("=========userName=======" + userName);

  // 如果没有从URL参数中获取到，并且请求方法是POST，那么尝试从请求体中获取
  if (!userName && "POST".equals(httpRequest.getMethod())) {
    try {
      var requestBody = "";
      var reader = httpRequest.getReader();
      var line;
      while ((line = reader.readLine()) != null) {
        requestBody += line;
      }
      if (requestBody) {
        var jsonBody = JSON.parse(requestBody);
        userName = jsonBody.userName;
        logmsg("=========userName1=======" + userName);
      }
    } catch (e) {
      logmsg("解析请求体失败：" + e);
    }
  }
  var result = common.hashMap();

  try {
    //1、用户全年登录次数
    var data1Sql1 = "select  COUNT(*) AS logins FROM TRI_USER_LOGIN_HISTORY WHERE EXTRACT(YEAR FROM ACCOUNT_LOGIN_TIME) = to_char(sysdate,'yyyy')-1 and USER_GID = '" + userName + "'";
    var data1List1 = $.queryService.jdbcTemplate.queryForList(data1Sql1);
    logmsg("=======data1List1========" + data1List1)
    var data1List = common.arrayList();
    for (var i = 0; i < data1List1.length; i++) {
        var map = common.hashMap();
        map.put('totalLogins', parseInt(data1List1[i].logins))
        data1List.add(map);
      }

    result.put("data1", data1List);
    logmsg("=======result========" + result)
    //2最早登录时间
    var data2Sql1 = "select   TO_CHAR(min(ACCOUNT_LOGIN_TIME ), 'yyyy\"年\"mm\"月\"dd\"日\"')  earliest_login   FROM TRI_USER_LOGIN_HISTORY where USER_GID='" + userName + "'";
    var data2List1 = $.queryService.jdbcTemplate.queryForList(data2Sql1);
    logmsg("=======data2List1========" + data2List1)
    var data2List = common.arrayList();
    for (var i = 0; i < data1List1.length; i++) {
      var map = common.hashMap();
      map.put('firstLoginDate', data2List1[i].earliest_login)
      data2List.add(map);
    }
    result.put("data2", data2List);
    //3、获取当年度最晚登录时间
    //var data3Sql1 = "SELECT  TO_CHAR(login_time+1/3, 'yyyy\"年\"mm\"月\"dd\"日\"') AS latestLoginDate, TO_CHAR(login_time+1/3, 'HH24:MI') AS latestLoginTime FROM (  SELECT  ACCOUNT_LOGIN_TIME AS login_time, ROW_NUMBER() OVER (ORDER BY   CASE WHEN TO_CHAR(ACCOUNT_LOGIN_TIME+1/3, 'HH24') < '05' THEN 0 ELSE 1 END,    CASE WHEN TO_CHAR(ACCOUNT_LOGIN_TIME+1/3, 'HH24') < '05' THEN ACCOUNT_LOGIN_TIME END ASC,   ACCOUNT_LOGIN_TIME DESC   ) AS rn FROM TRI_USER_LOGIN_HISTORY WHERE ACCOUNT_LOGIN_TIME >= ADD_MONTHS(TRUNC(SYSDATE, 'YEAR'), -12) AND ACCOUNT_LOGIN_TIME < TRUNC(SYSDATE, 'YEAR') AND USER_GID ='" + userName + "' ) WHERE rn = 1"
    var data3Sql1="SELECT  TO_CHAR(local_login_time, 'yyyy\"年\"mm\"月\"dd\"日\"') AS latestLoginDate, TO_CHAR(local_login_time, 'HH24:MI') AS latestLoginTime FROM ( SELECT   ACCOUNT_LOGIN_TIME + 1/3 AS local_login_time FROM TRI_USER_LOGIN_HISTORY  WHERE ACCOUNT_LOGIN_TIME >= ADD_MONTHS(TRUNC(SYSDATE, 'YEAR'), -12)  AND ACCOUNT_LOGIN_TIME < TRUNC(SYSDATE, 'YEAR') AND USER_GID = '" + userName + "' ORDER BY TO_CHAR(ACCOUNT_LOGIN_TIME + 1/3, 'HH24:MI:SS') DESC, ACCOUNT_LOGIN_TIME DESC  ) WHERE ROWNUM = 1"
    var data3List1 = $.queryService.jdbcTemplate.queryForList(data3Sql1);
    logmsg("=======data3List1========" + data3List1)
    var data3List = common.arrayList();
    for (var i = 0; i < data3List1.length; i++) {
        var map = common.hashMap();
        map.put('latestLoginDate', data3List1[i].latestLoginDate)
        map.put('latestLoginTime', data3List1[i].latestLoginTime)
        data3List.add(map);
      }
    result.put("data3", data3List);
//4、获取当累计第一次登录到当前时间天数
    var data4Sql1 = "SELECT   ROUND(SYSDATE - CAST(MIN(ACCOUNT_LOGIN_TIME) AS DATE)) AS days_since_first_login FROM TRI_USER_LOGIN_HISTORY where USER_GID='" + userName + "'";
    var data4List1 = $.queryService.jdbcTemplate.queryForList(data4Sql1);
    logmsg("=======data4List1========" + data4List1)
    var data4List = common.arrayList();
    for (var i = 0; i < data4List1.length; i++) {
      var map = common.hashMap();
      map.put('daysSinceFirstLogin', data4List1[i].days_since_first_login)
      data4List.add(map);
    }
    result.put("data4", data4List);
    //5、获取当年处理单量（创建运单量）
    var roleGid = "select DEFAULT_ROLE_GID from tri_user where user_gid= '" + userName + "' ";
    var roleGidList = $.queryService.jdbcTemplate.queryForList(roleGid);
    logmsg("=======roleGidList========" + roleGidList[0].DEFAULT_ROLE_GID)
    var roleGid = roleGidList[0].DEFAULT_ROLE_GID;
    var roleName = "select ROLE_NAME from tri_role where role_gid= '" + roleGid+ "' ";
    var roleNameList = $.queryService.jdbcTemplate.queryForList(roleName);
    logmsg("=======roleNameList========" + roleNameList[0].ROLE_NAME)
    var ROLE_NAME=roleNameList[0].ROLE_NAME;
    logmsg("=======ROLE_NAME========" + ROLE_NAME)
    if (ROLE_NAME.indexOf('物流') !==-1){
      var data5Sql1 = "select count(*) processedDocuments from  tri_tm_shipment   WHERE EXTRACT(YEAR FROM insert_date) = to_char(sysdate,'yyyy')-1 and insert_user ='" + userName + "' ";
      var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
      logmsg("=======data5List1111111========" )
    }else if (roleGid.indexOf('DEFAULT.CMBU_LOGISTICS_PIAN') !==-1){
      var data5Sql1 = "select count(*) processedDocuments from  tri_tm_settlement  WHERE EXTRACT(YEAR FROM insert_date) = to_char(sysdate,'yyyy')-1 and PUR_AUDIT_USER  ='" + userName + "' ";
      var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
      logmsg("=======data5List122222========" )
    }else if (ROLE_NAME.indexOf('财务') !==-1){
      var data5Sql1 = "select count(*) processedDocuments from  tri_tm_settlement  WHERE EXTRACT(YEAR FROM insert_date) = to_char(sysdate,'yyyy')-1 and FIN_AUDIT_USER ='" + userName + "' ";
      var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
      logmsg("=======data5List33333=======" )
    }
    else if (ROLE_NAME.indexOf('关务') !==-1){
      var data5Sql1 = "select count(*) processedDocuments from  tri_tm_settlement  WHERE EXTRACT(YEAR FROM insert_date) = to_char(sysdate,'yyyy')-1 and CUS_AUDIT_USER ='" + userName + "' ";
      var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
      logmsg("=======data5List55555========" )
    }
    else{
    var data5Sql1 = "select count(*) processedDocuments from  tri_tm_shipment   WHERE EXTRACT(YEAR FROM insert_date) = to_char(sysdate,'yyyy')-1 and insert_user ='" + userName + "' ";
    var data5List1 = $.queryService.jdbcTemplate.queryForList(data5Sql1);
    logmsg("=======data5List1========" + data5List1)
    }
    var data5List = common.arrayList();
    for (var i = 0; i < data5List1.length; i++) {
      var map = common.hashMap();
      map.put('processedDocuments', data5List1[i].processedDocuments)
      data5List.add(map);
    }
    result.put("data5", data5List);
    //6、用户超越了xx%用户
    var data6Sql1 = "WITH user_logins AS ( SELECT  USER_GID, COUNT(*) AS login_count FROM TRI_USER_LOGIN_HISTORY WHERE EXTRACT(YEAR FROM ACCOUNT_LOGIN_TIME) = EXTRACT(YEAR FROM SYSDATE) - 1 GROUP BY USER_GID),target_user AS ( SELECT login_count AS target_count FROM user_logins WHERE USER_GID  ='" + userName + "')SELECT ROUND((CAST(SUM(CASE WHEN ul.login_count < tu.target_count THEN 1 ELSE 0 END) AS FLOAT)  /  CAST(COUNT(*) AS FLOAT)) * 100, 2 ) AS percentile_beaten FROM  user_logins ul, target_user tu";
    var data6List1 = $.queryService.jdbcTemplate.queryForList(data6Sql1);
    logmsg("=======data6List1========" + data6List1)
    var data6List = common.arrayList();
    for (var i = 0; i < data6List1.length; i++) {
      var map = common.hashMap();
      map.put('loginPercent', data6List1[i].percentile_beaten)
      data6List.add(map);
    }
    logmsg("=======data6List========" + data6List)
    result.put("data6", data6List);

    //7、获取当年处理单量（处理运单量）做多月份
    var roleGid = "select DEFAULT_ROLE_GID from tri_user where user_gid= '" + userName + "' ";
    var roleGidList = $.queryService.jdbcTemplate.queryForList(roleGid);
    logmsg("=======roleGidList========" + roleGidList[0].DEFAULT_ROLE_GID)
    var roleGid = roleGidList[0].DEFAULT_ROLE_GID;
    var roleName = "select ROLE_NAME from tri_role where role_gid= '" + roleGid+ "' ";
    var roleNameList = $.queryService.jdbcTemplate.queryForList(roleName);
    logmsg("=======roleNameList========" + roleNameList[0].ROLE_NAME)
    var ROLE_NAME=roleNameList[0].ROLE_NAME;
    logmsg("=======ROLE_NAME========" + ROLE_NAME)
    if (ROLE_NAME.indexOf('物流') !==-1){
      var data7Sql1 = "SELECT *FROM ( SELECT EXTRACT(MONTH FROM insert_date) AS month_number,  COUNT(*) AS processedDocuments FROM tri_tm_shipment WHERE EXTRACT(YEAR FROM insert_date) = EXTRACT(YEAR FROM SYSDATE) - 1 AND insert_user = '" + userName + "' GROUP BY EXTRACT(MONTH FROM insert_date)  ORDER BY processedDocuments DESC) WHERE ROWNUM = 1";
      var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
      logmsg("=======data7List1111111========" )
    }else if (roleGid.indexOf('DEFAULT.CMBU_LOGISTICS_PIAN') !==-1){
      var data7Sql1 = "SELECT * FROM ( SELECT EXTRACT(MONTH FROM PUR_AUDIT_DATE) AS month_number,  COUNT(*) AS processedDocuments FROM tri_tm_settlement WHERE EXTRACT(YEAR FROM PUR_AUDIT_DATE) = EXTRACT(YEAR FROM SYSDATE) - 1 AND PUR_AUDIT_USER = '" + userName + "' GROUP BY EXTRACT(MONTH FROM PUR_AUDIT_date)  ORDER BY processedDocuments DESC) WHERE ROWNUM = 1";
      //var data7Sql1 = "select count(*) processedDocuments from  tri_tm_settlement  WHERE EXTRACT(YEAR FROM insert_date) = to_char(sysdate,'yyyy')-1 and PUR_AUDIT_USER  ='" + userName + "' ";
      var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
      logmsg("=======data7List122222========" )
    }else if (ROLE_NAME.indexOf('财务') !==-1){
      var data7Sql1 = "SELECT * FROM ( SELECT EXTRACT(MONTH FROM FIN_AUDIT_DATE) AS month_number,  COUNT(*) AS processedDocuments FROM tri_tm_settlement WHERE EXTRACT(YEAR FROM FIN_AUDIT_DATE) = EXTRACT(YEAR FROM SYSDATE) - 1 AND FIN_AUDIT_USER = '" + userName + "' GROUP BY EXTRACT(MONTH FROM FIN_AUDIT_date)  ORDER BY processedDocuments DESC) WHERE ROWNUM = 1";
      //var data7Sql1 = "SELECT *FROM ( SELECT EXTRACT(MONTH FROM insert_date) AS month_number,  COUNT(*) AS processedDocuments FROM tri_tm_shipment WHERE EXTRACT(YEAR FROM insert_date) = EXTRACT(YEAR FROM SYSDATE) - 1 AND insert_user = '" + userName + "' GROUP BY EXTRACT(MONTH FROM insert_date)  ORDER BY processedDocuments DESC) WHERE ROWNUM = 1";
      var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
      logmsg("=======data7List33333=======" )
    }
    else if (ROLE_NAME.indexOf('关务') !==-1){
      var data7Sql1 = "SELECT *FROM ( SELECT EXTRACT(MONTH FROM CUS_AUDIT_DATE) AS month_number,  COUNT(*) AS processedDocuments FROM CUS_AUDIT_USER WHERE EXTRACT(YEAR FROM FIN_AUDIT_DATE) = EXTRACT(YEAR FROM SYSDATE) - 1 AND CUS_AUDIT_USER = '" + userName + "' GROUP BY EXTRACT(MONTH FROM CUS_AUDIT_date)  ORDER BY processedDocuments DESC) WHERE ROWNUM = 1";

      //var data7Sql1 = "select count(*) processedDocuments from  tri_tm_settlement  WHERE EXTRACT(YEAR FROM insert_date) = to_char(sysdate,'yyyy')-1 and CUS_AUDIT_USER ='" + userName + "' ";
      var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
      logmsg("=======data7List55555========" )
    }
    else{
      var data7Sql1 = "SELECT  NVL(month_number, 1) AS month_number,  NVL(processedDocuments, 0) AS processedDocuments FROM (  SELECT  EXTRACT(MONTH FROM insert_date) AS month_number, COUNT(*) AS processedDocuments FROM tri_tm_shipment WHERE EXTRACT(YEAR FROM insert_date) = EXTRACT(YEAR FROM SYSDATE) - 1  AND insert_user = '" + userName + "' GROUP BY EXTRACT(MONTH FROM insert_date) ORDER BY processedDocuments DESC)WHERE ROWNUM = 1 UNION ALL SELECT 1 AS month_number, 0 AS processedDocuments FROM DUAL WHERE NOT EXISTS (  SELECT 1 FROM tri_tm_shipment WHERE EXTRACT(YEAR FROM insert_date) = EXTRACT(YEAR FROM SYSDATE) - 1 AND insert_user = '" + userName + "')";
      var data7List1 = $.queryService.jdbcTemplate.queryForList(data7Sql1);
      logmsg("=======data7List7========" + data7List1)
    }
    var data7List = common.arrayList();
    for (var i = 0; i < data7List1.length; i++) {
      var map = common.hashMap();
      map.put('peakCount', data7List1[i].processedDocuments)
      map.put('peakMonth', data7List1[i].month_number)
      data7List.add(map);
    }
    logmsg("=======data7List========" + data7List)
    result.put("data7", data7List);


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
  logmsg("=======getMmbuInladKanbanData=======结束========")
}
httpHandlers.getAnnualKanbanData.path = '/app/getAnnualKanbanData'