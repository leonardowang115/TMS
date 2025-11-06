function logmsg(msg) {
    common.getLogger("**********abnormal_task.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//承运商异常审批邮件提醒
tasks.abnormalServSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalServSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.SER_AUDIT").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, "DEFAULT.SERVPROV_PORTAL");
  }
  logmsg("==================abnormalServSendMail结束================")
}

//CMBU组件国内物流异常审批邮件提醒
tasks.abnormalCmbuInlandLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalCmbuInlandLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国内").eq("execute_bu", "CMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + common.toJson(dataList));

  // var roleNameList = common.arrayList();
  // roleNameList.add("DEFAULT.CMBU_INLAND_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, "DEFAULT.CMBU_INLAND_LOGISTICS");
  }
  logmsg("==================abnormalCmbuInlandLogSendMail结束================")
}

//CMBU组件国际物流异常审批邮件提醒
tasks.abnormalCmbuOverseaLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalCmbuOverseaLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国际").eq("execute_bu", "CMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + common.toJson(dataList));

  // var roleNameList = common.arrayList();
  // roleNameList.add("DEFAULT.CMBU_OVERSEA_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, "DEFAULT.CMBU_OVERSEA_LOGISTICS");
  }
  logmsg("==================abnormalCmbuOverseaLogSendMail结束================")
}

//CMBU组件单证关务异常审批邮件提醒
tasks.abnormalCmbuCusSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalCmbuCusSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.CUSTOMOS_AUDIT").eq("execute_bu", "CMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  // var roleNameList = common.arrayList();
  // roleNameList.add("DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, "DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS");
  }
  logmsg("==================abnormalCmbuCusSendMail结束================")
}

//CMBU组件物流计划(交付)异常审批邮件提醒
tasks.abnormalCmbuPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalCmbuPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").eq("execute_bu", "CMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.CMBU_LOGISTICS_PIAN");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalCmbuPurSendMail结束================")
}

function abnormalSendMail($, rows, roleNameList) {
  logmsg("==================abnormalSendMail开始================")
	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  var emailList = common.arrayList();
  var sysdate = common.getNewDayToDayStr(new Date());
  logmsg("======otmHost=====" + otmHost);
  //根据角色获取用户邮箱
  if (roleNameList == "DEFAULT.SERVPROV_PORTAL") {
    //1、承运商邮件
    var listByCarrier = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      if (!common.isNullOrEmpty(rows[i].carrier_id)) {
        if (!listByCarrier[rows[i].carrier_id]) {
          var list = common.arrayList();
          list.add(rows[i]);
          listByCarrier.put(rows[i].carrier_id, list);
        }else {
          listByCarrier[rows[i].carrier_id].add(rows[i]);
        }
      }
    }
    //获取物流用户所有信息
    var userNameMap = common.hashMap();
    var userList = $.queryService.select("user").eq("default_role_gid", "DEFAULT.LOGISTICS").findAll();
    for (var i = 0; i < userList.length; i++) {
      userNameMap.put(userList[i].user_gid, (!common.isNullOrEmpty(userList[i].common_name) ? userList[i].common_name : userList[i].user_xid))
    }
    //1.1、遍历分组分别给被承运商发送邮件
    for (var key in listByCarrier) {
      var servEmailList = common.arrayList();
      var list1 = listByCarrier.get(key);
      if (list1.length > 0) {
        var emailListSqlList = $.queryService.select("md_contact_query").eq("party_id", key).findAll();
        for (var l = 0; l < emailListSqlList.length; l++) {
          if (!common.isNullOrEmpty( emailListSqlList[l].email)) {
            var ser_address_list = emailListSqlList[l].email.toString().split(",");
            logmsg("=========ser_address_list=========" + ser_address_list);
            for (var m = 0; m < ser_address_list.length; m++) {
              servEmailList.add(ser_address_list[m]);
            }
          }
        }

        logmsg("=========servEmailList=====1=====" + servEmailList);
        if (otmHost.indexOf('otms.trinasolar')<0) {
          servEmailList.clear()
          servEmailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
        }
        logmsg("=========servEmailList=====2=====" + servEmailList);

        //1.2、构造邮件内容
        if (servEmailList.length > 0) {
          var title="异常管理审核提醒";
          if (otmHost.indexOf('otms.trinasolar')<0) {
            title = '【测试】' + title;
          }
          var handUrl = "https://otms.trinasolar.com/#/l/tm_abnormal_event_search";
          var content = "您好！截止时间["+ sysdate +"]，您有以下异常待审批，请及时处理(处理地址:"+ handUrl +")：\n\t"
          content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>提单号</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>订舱号</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>异常代码</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>基础单号</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>运单号</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>承运商简称</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>订单类型</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>所属BU</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>所属物流</th>"+
          "</tr>"
          for (var k = 0; k < list1.length; k++) {
            var bl_no = common.isNullOrEmpty(list1[k].bl_no) ? '' : list1[k].bl_no;
            var booking_no = common.isNullOrEmpty(common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no) ? '' : (common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no);
            var code = common.isNullOrEmpty(list1[k].code) ? '' : list1[k].code;
            var order_base_no = common.isNullOrEmpty(list1[k].order_base_no) ? '' : list1[k].order_base_no;
            var shipment_no = common.isNullOrEmpty(list1[k].shipment_no) ? '' : list1[k].shipment_no;
            var carrier_name = common.isNullOrEmpty(list1[k].carrier_name) ? '' : list1[k].carrier_name;
            var order_type = common.isNullOrEmpty(list1[k].order_type) ? '' : list1[k].order_type;
            var execute_bu = common.isNullOrEmpty(list1[k].execute_bu) ? '' : list1[k].execute_bu;
            var original_insert_user_data = common.isNullOrEmpty(list1[k].original_insert_user) ? '' : list1[k].original_insert_user;
            logmsg("===========original_insert_user_data=======" + original_insert_user_data);
            var original_insert_user = '';
            if (common.isNullOrEmpty(userNameMap.get(original_insert_user_data)) && original_insert_user_data != '') {
              var userDataList = $.queryService.select("user").eq("user_gid", original_insert_user_data).findAll();
              logmsg("===========userDataList=======" + userDataList);
              if (userDataList.length > 0) {
                userNameMap.put(userDataList[0].user_gid, (!common.isNullOrEmpty(userDataList[0].common_name) ? userDataList[0].common_name : userDataList[0].user_xid))
              }
            }
            logmsg("===========userNameMap===22====" + userNameMap);
            original_insert_user = !common.isNullOrEmpty(userNameMap.get(original_insert_user_data)) ? userNameMap.get(original_insert_user_data) : '';
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ bl_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ booking_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ code +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ order_base_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ shipment_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ carrier_name +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ order_type +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ execute_bu +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ original_insert_user +"</td>"+
            "</tr>"
          }
          content = content + "</table>"
          content = content + "谢谢！"

          //2.2、发送邮件
          var ccList = common.arrayList();
          messageEmailService.sendNoAtt(title, content, servEmailList, ccList, "eu_email_account")
        }else {
          // throw '无承运商'+ list1[0].carrier_name +'的联系邮箱'
          logmsg('==================无承运商['+ list1[0].carrier_name +']的联系邮箱================')
        }
      }
    }
  }else if (roleNameList == "DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS") {
    //2、组件单证关务按销售区域分组发送邮件
    var listBySalesArea = common.hashMap();
    logmsg("======rows=====" + rows);
    for (var i = 0; i < rows.length; i++) {
      if (!common.isNullOrEmpty(rows[i].sales_area)) {
        if (!listBySalesArea[rows[i].sales_area]) {
          var list = common.arrayList();
          list.add(rows[i]);
          listBySalesArea.put(rows[i].sales_area, list);
        }else {
          listBySalesArea[rows[i].sales_area].add(rows[i]);
        }
      }
    }
    //2.1、查询参数配置获取
    var cusEmailList = $.queryService.select("md_base_data").eq("query_type", "SALES_AREA_TO_CUS_EMAIL").eq("execute_bu", "CMBU").isNotNull("des").findAll();
    var cusEmailListBySalesArea = common.hashMap();
    for (var i = 0; i < cusEmailList.length; i++) {
      if (!cusEmailListBySalesArea[cusEmailList[i].sou1]) {
        var list = common.arrayList();
        list.add(cusEmailList[i].des);
        cusEmailListBySalesArea.put(cusEmailList[i].sou1, list);
      }else {
        cusEmailListBySalesArea[cusEmailList[i].sou1].add(cusEmailList[i].des)
      }
    }
    //获取物流用户所有信息
    var userNameMap = common.hashMap();
    var userList = $.queryService.select("user").eq("default_role_gid", "DEFAULT.LOGISTICS").findAll();
    for (var i = 0; i < userList.length; i++) {
      userNameMap.put(userList[i].user_gid, (!common.isNullOrEmpty(userList[i].common_name) ? userList[i].common_name : userList[i].user_xid))
    }
    logmsg("===========userNameMap=======" + userNameMap);
    //2.2、遍历分组分别给被关务发送邮件
    logmsg("======listBySalesArea=====" + listBySalesArea);
    for (var key in listBySalesArea) {
      var cusEmailList = common.arrayList();
      var list1 = listBySalesArea.get(key);
      logmsg("======list1=====" + list1);
      if (list1.length > 0) {
        if (!common.isNullOrEmpty(cusEmailListBySalesArea.get(key))) {
          cusEmailList.addAll(cusEmailListBySalesArea.get(key));
        }

        logmsg("=========cusEmailList=====1=====" + cusEmailList);
        if (otmHost.indexOf('otms.trinasolar')<0) {
          cusEmailList.clear()
          cusEmailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
          cusEmailList.add("719603766@qq.com");
        }
        logmsg("=========cusEmailList=====2=====" + cusEmailList);

        //1.2、构造邮件内容
        if (cusEmailList.length > 0) {
          var title="异常管理审核提醒";
          if (otmHost.indexOf('otms.trinasolar')<0) {
            title = '【测试】' + title;
          }
          var handUrl = "https://otms.trinasolar.com/#/l/tm_abnormal_event_search";
          var content = "您好！截止时间["+ sysdate +"]，您有以下异常待审批，请及时处理(处理地址:"+ handUrl +")：\n\t"
          content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>提单号</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>订舱号</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>异常代码</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>基础单号</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>运单号</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>承运商简称</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>所属物流</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>销售区域</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>PI</th>"+
          "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>目的港</th>"+
          "</tr>"
          for (var k = 0; k < list1.length; k++) {
            var bl_no = common.isNullOrEmpty(list1[k].bl_no) ? '' : list1[k].bl_no;
            var booking_no = common.isNullOrEmpty(common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no) ? '' : (common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no);
            var code = common.isNullOrEmpty(list1[k].code) ? '' : list1[k].code;
            var order_base_no = common.isNullOrEmpty(list1[k].order_base_no) ? '' : list1[k].order_base_no;
            var shipment_no = common.isNullOrEmpty(list1[k].shipment_no) ? '' : list1[k].shipment_no;
            var carrier_name = common.isNullOrEmpty(list1[k].carrier_name) ? '' : list1[k].carrier_name;
            var sales_area = common.isNullOrEmpty(list1[k].sales_area) ? '' : list1[k].sales_area;
            var dest_port_name = common.isNullOrEmpty(list1[k].dest_port_name) ? '' : list1[k].dest_port_name;
            var original_insert_user_data = common.isNullOrEmpty(list1[k].original_insert_user) ? '' : list1[k].original_insert_user;
            logmsg("===========original_insert_user_data=======" + original_insert_user_data);
            var original_insert_user = '';
            if (common.isNullOrEmpty(userNameMap.get(original_insert_user_data)) && original_insert_user_data != '') {
              var userDataList = $.queryService.select("user").eq("user_gid", original_insert_user_data).findAll();
              logmsg("===========userDataList=======" + userDataList);
              if (userDataList.length > 0) {
                userNameMap.put(userDataList[0].user_gid, (!common.isNullOrEmpty(userDataList[0].common_name) ? userDataList[0].common_name : userDataList[0].user_xid))
              }
            }
            logmsg("===========userNameMap===22====" + userNameMap);
            original_insert_user = !common.isNullOrEmpty(userNameMap.get(original_insert_user_data)) ? userNameMap.get(original_insert_user_data) : '';
            var pi_no = common.isNullOrEmpty(list1[k].pi_no) ? '' : list1[k].pi_no;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ bl_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ booking_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ code +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ order_base_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ shipment_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ carrier_name +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ original_insert_user +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ sales_area +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ pi_no +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ dest_port_name +"</td>"+
            "</tr>"
          }
          content = content + "</table>"
          content = content + "谢谢！"

          //2.2、发送邮件
          var ccList = common.arrayList();
          messageEmailService.sendNoAtt(title, content, cusEmailList, ccList, "eu_email_account")
        }else {
          // throw '无销售区域['+ key +']对应的关务联系邮箱'
          logmsg('==================无销售区域['+ key +']对应的关务联系邮箱================')
        }
      }
    }
  }else if (roleNameList == "DEFAULT.CMBU_INLAND_LOGISTICS" || roleNameList == "DEFAULT.CMBU_OVERSEA_LOGISTICS" || roleNameList == "DEFAULT.MMBU_INLAND_LOGISTICS") {
    //1、按原始单据创建人分组
    var listByOriginal = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      if (!common.isNullOrEmpty(rows[i].original_insert_user)) {
        if (!listByOriginal[rows[i].original_insert_user]) {
          var list = common.arrayList();
          list.add(rows[i]);
          listByOriginal.put(rows[i].original_insert_user, list);
        }else {
          listByOriginal[rows[i].original_insert_user].add(rows[i]);
        }
      }
    }
    //获取物流用户所有信息
    var userNameMap = common.hashMap();
    var userEmailMap = common.hashMap();
    var userList = $.queryService.select("user").eq("default_role_gid", "DEFAULT.LOGISTICS").findAll();
    for (var i = 0; i < userList.length; i++) {
      userNameMap.put(userList[i].user_gid, (!common.isNullOrEmpty(userList[i].common_name) ? userList[i].common_name : userList[i].user_xid))
      userEmailMap.put(userList[i].user_gid, (!common.isNullOrEmpty(userList[i].email) ? userList[i].email : 'noEmail'))
    }
    //1.1、遍历分组分别给被承运商发送邮件
    for (var key in listByOriginal) {
      var logEmailList = common.arrayList();
      var list1 = listByOriginal.get(key);
      if (list1.length > 0) {
        var userEmailData = userEmailMap.get(key);
        var original_insert_user = userNameMap.get(key);
        if (common.isNullOrEmpty(userEmailData) || common.isNullOrEmpty(original_insert_user)) {
          var userDataList = $.queryService.select("user").eq("user_gid", key).findAll();
          if (userDataList.length > 0) {
            userNameMap.put(userDataList[0].user_gid, (!common.isNullOrEmpty(userDataList[0].common_name) ? userDataList[0].common_name : userDataList[0].user_xid))
            userEmailMap.put(userDataList[0].user_gid, (!common.isNullOrEmpty(userDataList[0].email) ? userDataList[0].email : 'noEmail'))
          }
        }
        userEmailData = userEmailMap.get(key);
        original_insert_user = common.isNullOrEmpty(userNameMap.get(key)) ? '' : userNameMap.get(key);
        if (!common.isNullOrEmpty(userEmailData) && userEmailData != 'noEmail') {
          logEmailList.add(userEmailData);
          logmsg("=========logEmailList=====1=====" + logEmailList);
          if (otmHost.indexOf('otms.trinasolar')<0) {
            logEmailList.clear()
            logEmailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
          }
          logmsg("=========logEmailList=====2=====" + logEmailList);

          //1.2、构造邮件内容
          if (logEmailList.length > 0) {
            var title="异常管理审核提醒";
            if (roleNameList == "DEFAULT.CMBU_INLAND_LOGISTICS") {
              title = '国内业务-' + title;
            }else if (roleNameList == "DEFAULT.CMBU_OVERSEA_LOGISTICS") {
              title = '国际业务-' + title;
            }
            if (otmHost.indexOf('otms.trinasolar')<0) {
              title = '【测试】' + title;
            }
            var handUrl = "https://otms.trinasolar.com/#/l/tm_abnormal_event_search";
            var content = "您好！截止时间["+ sysdate +"]，您有以下异常待审批，请及时处理(处理地址:"+ handUrl +")：\n\t"
            content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>提单号</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>订舱号</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>异常代码</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>基础单号</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>运单号</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>承运商简称</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>物流审批人</th>"+
            "</tr>"
            for (var k = 0; k < list1.length; k++) {
              var bl_no = common.isNullOrEmpty(list1[k].bl_no) ? '' : list1[k].bl_no;
              var booking_no = common.isNullOrEmpty(common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no) ? '' : (common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no);
              var code = common.isNullOrEmpty(list1[k].code) ? '' : list1[k].code;
              var order_base_no = common.isNullOrEmpty(list1[k].order_base_no) ? '' : list1[k].order_base_no;
              var shipment_no = common.isNullOrEmpty(list1[k].shipment_no) ? '' : list1[k].shipment_no;
              var carrier_name = common.isNullOrEmpty(list1[k].carrier_name) ? '' : list1[k].carrier_name;
              content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
              "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ bl_no +"</td>"+
              "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ booking_no +"</td>"+
              "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ code +"</td>"+
              "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ order_base_no +"</td>"+
              "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ shipment_no +"</td>"+
              "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ carrier_name +"</td>"+
              "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ original_insert_user +"</td>"+
              "</tr>"
            }
            content = content + "</table>"
            content = content + "谢谢！"

            //2.2、发送邮件
            var ccList = common.arrayList();
            messageEmailService.sendNoAtt(title, content, logEmailList, ccList, "eu_email_account")
          }else {
            // throw '无承运商'+ list1[0].carrier_name +'的联系邮箱'
            logmsg('==================无原始单据创建人['+ list1[0].original_insert_user +']的联系邮箱================')
          }
        }
      }
    }
  }else if (roleNameList.length > 0) {
    //3、除承运商的业务邮件
    var userSelectSql = "select t.user_xid,t.email from tri_user t left join tri_user_role_grant a on a.user_gid = t.user_gid where t.default_role_gid in "+roleNameList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+ " or a.role_gid in "+roleNameList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','");
    logmsg("======userSelectSql=====" + userSelectSql);
    var userList = $.queryService.jdbcTemplate.queryForList(userSelectSql);
    var emailSet = new java.util.HashSet();
    for (var i = 0; i < userList.length; i++) {
      if(!common.isNullOrEmpty(userList[i].email)){
        emailSet.add(userList[i].email);
      }
    }

    emailSet.forEach(function(email){
      emailList.add(email);
    })

    logmsg("=========emailList=====1=====" + emailList);
    if (otmHost.indexOf('otms.trinasolar')<0) {
      emailList.clear()
      emailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
    }
    logmsg("=========emailList=====2=====" + emailList);

    //获取物流用户所有信息
    var userNameMap = common.hashMap();
    var userList = $.queryService.select("user").eq("default_role_gid", "DEFAULT.LOGISTICS").findAll();
    for (var i = 0; i < userList.length; i++) {
      userNameMap.put(userList[i].user_gid, (!common.isNullOrEmpty(userList[i].common_name) ? userList[i].common_name : userList[i].user_xid))
    }
    logmsg("===========userNameMap=======" + userNameMap);
    //3.1、构造邮件内容
    if (emailList.length > 0) {
      var title="异常管理审核提醒";
      if (roleNameList[0] == 'DEFAULT.TBU_INLAND_LOGISTICS') {
        title = '国内业务-' + title;
      }else if (roleNameList[0] == 'DEFAULT.TBU_OVERSEA_LOGISTICS') {
        title = '国际业务-' + title;
      }
      if (otmHost.indexOf('otms.trinasolar')<0) {
        title = '【测试】' + title;
      }
      var handUrl = "https://otms.trinasolar.com/#/l/tm_abnormal_event_search";
      var content = "您好！截止时间["+ sysdate +"]，您有以下异常待审批，请及时处理(处理地址:"+ handUrl +")：\n\t"
      content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>提单号</th>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>订舱号</th>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>异常代码</th>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>基础单号</th>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>运单号</th>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>承运商简称</th>"+
      "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>所属物流</th>"+
      "</tr>"
      for (var k = 0; k < rows.length; k++) {
        var bl_no = common.isNullOrEmpty(rows[k].bl_no) ? '' : rows[k].bl_no;
        var booking_no = common.isNullOrEmpty(common.isNullOrEmpty(rows[k].booking_no) ? rows[k].bl_no : rows[k].booking_no) ? '' : (common.isNullOrEmpty(rows[k].booking_no) ? rows[k].bl_no : rows[k].booking_no);
        var code = common.isNullOrEmpty(rows[k].code) ? '' : rows[k].code;
        var order_base_no = common.isNullOrEmpty(rows[k].order_base_no) ? '' : rows[k].order_base_no;
        var shipment_no = common.isNullOrEmpty(rows[k].shipment_no) ? '' : rows[k].shipment_no;
        var carrier_name = common.isNullOrEmpty(rows[k].carrier_name) ? '' : rows[k].carrier_name;
        var original_insert_user_data = common.isNullOrEmpty(rows[k].original_insert_user) ? '' : rows[k].original_insert_user;
        logmsg("===========original_insert_user_data=======" + original_insert_user_data);
        var original_insert_user = '';
        if (common.isNullOrEmpty(userNameMap.get(original_insert_user_data)) && original_insert_user_data != '') {
          var userDataList = $.queryService.select("user").eq("user_gid", original_insert_user_data).findAll();
          logmsg("===========userDataList=======" + userDataList);
          if (userDataList.length > 0) {
            userNameMap.put(userDataList[0].user_gid, (!common.isNullOrEmpty(userDataList[0].common_name) ? userDataList[0].common_name : userDataList[0].user_xid))
          }
        }
        logmsg("===========userNameMap===22====" + userNameMap);
        original_insert_user = !common.isNullOrEmpty(userNameMap.get(original_insert_user_data)) ? userNameMap.get(original_insert_user_data) : '';
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
        "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ bl_no +"</td>"+
        "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ booking_no +"</td>"+
        "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ code +"</td>"+
        "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ order_base_no +"</td>"+
        "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ shipment_no +"</td>"+
        "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ carrier_name +"</td>"+
        "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ original_insert_user +"</td>"+
        "</tr>"
      }
      content = content + "</table>"
      content = content + "谢谢！"

      //3.2、发送邮件
      var ccList = common.arrayList();
      messageEmailService.sendNoAtt(title, content, emailList, ccList, "eu_email_account")
    }else {
      // throw '无角色'+ roleNameList +'的用户邮箱'
      logmsg('==================无角色['+ roleNameList +']的用户邮箱================')
    }
  }else {
    // throw '无角色信息，无法获取邮箱'
    logmsg('==================无角色信息，无法获取邮箱================')
  }
  logmsg("==================abnormalSendMail结束================")
}

//TBU支架国内物流异常审批邮件提醒
tasks.abnormalTbuInlandLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuInlandLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国内").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_INLAND_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuInlandLogSendMail结束================")
}

//TBU支架国际物流异常审批邮件提醒
tasks.abnormalTbuOverseaLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuOverseaLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国际").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_OVERSEA_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuOverseaLogSendMail结束================")
}

//TBU支架单证关务异常审批邮件提醒
tasks.abnormalTbuCusSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuCusSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.CUSTOMOS_AUDIT").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_DOCUMENTS_CUSTOMS_AFFAIRS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuCusSendMail结束================")
}

//TBU支架国内采购异常审批邮件提醒
tasks.abnormalTbuInlandPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuInlandPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").llike("order_type", "国内").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_INLAND_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuInlandPurSendMail结束================")
}

//TBU支架国际采购异常审批邮件提醒
tasks.abnormalTbuOverseaPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuOverseaPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").llike("order_type", "国际").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_OVERSEA_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuOverseaPurSendMail结束================")
}


//MMBU主材国内物流异常审批邮件提醒
tasks.abnormalMmbuLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalMmbuLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").eq("execute_bu", "MMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  // var roleNameList = common.arrayList();
  // roleNameList.add("DEFAULT.MMBU_INLAND_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, "DEFAULT.MMBU_INLAND_LOGISTICS");
  }
  logmsg("==================abnormalMmbuLogSendMail结束================")
}

//MMBU主材国内采购异常审批邮件提醒
tasks.abnormalMmbuPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalMmbuPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").eq("execute_bu", "MMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.MMBU_INLAND_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalMmbuPurSendMail结束================")
}



//ESBU储能国内物流异常审批邮件提醒
tasks.abnormalEsbuInlandLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuInlandLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国内").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.ESBU_INLAND_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuInlandLogSendMail结束================")
}

//ESBU储能国际物流异常审批邮件提醒
tasks.abnormalEsbuOverseaLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuOverseaLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国际").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.ESBU_OVERSEA_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuOverseaLogSendMail结束================")
}

//ESBU储能单证关务异常审批邮件提醒
tasks.abnormalEsbuCusSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuCusSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.CUSTOMOS_AUDIT").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.ESBU_DOCUMENTS_CUSTOMS_AFFAIRS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuCusSendMail结束================")
}

//ESBU储能国内采购异常审批邮件提醒
tasks.abnormalEsbuInlandPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuInlandPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").llike("order_type", "国内").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.ESBU_INLAND_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuInlandPurSendMail结束================")
}

//ESBU储能国际采购异常审批邮件提醒
tasks.abnormalEsbuOverseaPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuOverseaPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").llike("order_type", "国际").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  // roleNameList.add("DEFAULT.ESBU_OVERSEA_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuOverseaPurSendMail结束================")
}


//组长异常审批（按照工作组细分发送)
tasks.abnormalSendLeaderMail = function ($, taskContext, args) {
  logmsg("==================abnormalSendLeaderMail================")
  var abnormal_work_group_email_list = $.queryService.select("md_base_data").eq("query_type", "ABNORMAL_WORK_GROUP_EMAIL").findAll()
  if(abnormal_work_group_email_list.size()>0){
    var work_group_list=common.arrayList()
    var work_group_map=common.hashMap()
    abnormal_work_group_email_list.forEach(function (item){
      work_group_list.add(item.sou1)
      work_group_map.put(item.sou1,item.des)
    })
    var dataList = $.queryService.select("tm_abnormal_event_for_leader_query").in("log_work_group",work_group_list).findAll();
    logmsg("========dataList=======" + common.toJson(dataList));
    if (dataList.length > 0) {
      var map = dataList.stream().collect(Collectors.groupingBy(function (row) {
        return row.log_work_group
      }));
      map.forEach(function (key,list){
        //对每一个物流工作组发一封邮箱
        abnormalSendLeader($,list,work_group_map.get(key))
      })
    }
  }

}
//异常-组长发送邮件公共方法
function abnormalSendLeader($, list,email) {
  logmsg("==================abnormalSendLeader开始================")
  var logwireHost = common.get_preference($,'LogwireHost', '');
  var title="国际业务-异常管理组长审核提醒";
  if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
    title="国际业务-异常管理组长审核提醒(测试)"
  }
  var data_str=common.formatDateTime(common.now(), "yyyy-MM-dd HH:mm:ss").toString()
  logmsg("data_str"+data_str)
  logmsg("list未"+common.toJson(list))
  var content="截止时间["+data_str+"]，您有"+(list.size())+"条异常待审批，请及时处理(处理地址:https://otms.trinasolar.com/#/l/tm_abnormal_event_search)";
  var emailFinalList = common.getFinalEmailList(email);
  logmsg("最后的emailList=========="+emailFinalList);

  //记录邮件发送日志
  var email_log_map=common.hashMap()
  email_log_map.put("email_type","异常管理组长审核提醒")
  email_log_map.put("email_from","mail.trinasolar.com")
  email_log_map.put("email_to",emailFinalList)
  email_log_map.put("email_title",title)
  email_log_map.put("email_text",content)
  email_log_map.put("insert_user",$.userName)
  $.queryService.insert("tm_email_log",email_log_map);
  if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0  || common.isNullOrEmpty(logwireHost)) {
    //测试环境
    var email_list=common.arrayList()
    email_list.add('719603766@qq.com')
    email_list.add('dade.dong@logwirecloud.com')
    messageEmailService.send(title, content,email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
  }else{
    //生产
    messageEmailService.send(title, content,emailFinalList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
  }
}