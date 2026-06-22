function logmsg(msg) {
    common.getLogger("**********in_order_release.js**********").info(msg);
}
// 欧洲订单发放方法集合

var HTTPREQUEST = Java.type("jodd.http.HttpRequest");
var ResponseData = Java.type("logwire.web.service.ResponseData");// 引用java的ResponseData类，创建响应【ResponseData】实例使用
// var Base64 = Java.type("java.util.Base64");
// var StandardCharsets = Java.type("java.nio.charset.StandardCharsets");


//获取海航（HIH）的token：在推送订单给海航时需要的token
common.getHIHToken = function ($) {
    // 查询是否已经有token
    var token_row = $.queryService.select("adapter_token").eq("title", "订单推送海航Token").and("update_date >sysdate-1").find(); // 查询token数据
    if (token_row) {
        return token_row.token;
    }
    else {
        var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "getHIHToken", common.hashMap());
        result = JSON.parse(result);
        var token = result.data.access_token;
        var token_row_update = $.queryService.select("adapter_token").eq("title", "订单推送海航Token").find(); // 查询token数据
        if (token_row_update) {
            $.queryService.createUpdate("adapter_token").set("token", token).eq("id", token_row_update.id).update();// 更新token数据
        }
        else {
            var token_map = common.hashMap();
            token_map.title = "订单推送海航Token";
            token_map.token = token;
            $.queryService.insert("adapter_token", token_map); // 插入数据
        }
        return token;
    }
}

// 订单判断SO是否超量方法
common.order_so_qty_check = function ($, order_no) {
    var resultMap = common.hashMap();
    resultMap.sucess = true;
    resultMap.message = "";

    //1、获取订单下所有SO，并查询SO数据，有则获取id，无则根据SO查询接口获取id
    var inOrderLineSoNoSql = "select so_no from tri_in_order_line where order_no = '"+ order_no +"' and so_no is not null and upper(so_no) <> 'WAITING UPDATE'  group by so_no";
    logmsg("==========inOrderLineSoNoSql=======" + inOrderLineSoNoSql);
    var inOrderLineSoNoList = $.queryService.jdbcTemplate.queryForList(inOrderLineSoNoSql);
    logmsg("==========inOrderLineSoNoList=======" + inOrderLineSoNoList);
    var soNoList = common.arrayList();
    if (inOrderLineSoNoList != null && inOrderLineSoNoList.length > 0) {
      for (var i = 0; i < inOrderLineSoNoList.length; i++) {
        soNoList.add(inOrderLineSoNoList[i].so_no);
      }
      logmsg("==========soNoList===1====" + soNoList);
      var soDataList = $.queryService.select("tm_so_order").in("order_number",soNoList).findAll();
      logmsg("==========soDataList=======" + soDataList);
      //1.1、获取已有的SOid
      var soDataIdList = common.arrayList();
      var soDataIdMap = common.hashMap();
      for (var i = 0; i < soDataList.length; i++) {
        soDataIdList.add(soDataList[i].header_id);
        soNoList.remove(soDataList[i].order_number);
        soDataIdMap.put(soDataList[i].header_id, soDataList[i].order_number);
      }
      logmsg("==========soNoList===2====" + soNoList);
      var errorSo = "";
      if (soNoList.length > 0) {
        //1.2、查询SO接口获取剩余SOid
        for (var i = 0; i < soNoList.length; i++) {
          var soRetuenMap = common.so_order_header_order_number($, soNoList[i]);
          if (common.isNullOrEmpty(soRetuenMap.headerId)) {
            errorSo = errorSo == "" ? soNoList[i] : errorSo + "," + soNoList[i];
          }else {
            soDataIdList.add(soRetuenMap.headerId);
          }
        }
      }
      if (errorSo != "") {
        resultMap.sucess = false;
        resultMap.message += common.messageTransport($, "message.so_qty_check.so_exists", [errorSo], "未找到SO[{0}]。");
        return resultMap;
      }else {
        //2、根据SOid，查询SOLine接口获取明细数据
        var soLineRetuenMap = common.so_order_line_header_list($, soDataIdList);
        //3、分SO校验数量是否超发
        // for (var key in soLineRetuenMap) {
        //   var header_id = key;
        //   var order_number = soDataIdMap.get(key);
        //   logmsg("==========header_id=======" + header_id);
        //   logmsg("==========order_number=======" + order_number);
        // }
        var so_sql = "select so_no, so_qty, order_qty from ( select ol.so_no, sum(ol.qty) order_qty from tri_in_order_line ol left join tri_in_order b1 on b1.id = ol.order_id where (b1.status in ( 'Loading', 'Loaded', 'Released' ) or b1.order_no = '" + order_no + "') and ol.so_no in( select b2_1.so_no from tri_in_order_line b2_1 where b2_1.order_no = '" + order_no + "' ) and upper(ol.so_no) <> 'WAITING UPDATE' and b1.business_type <> 'Transfer' group by ol.so_no ) t1 left join ( select b2.order_number, sum(ordered_quantity) so_qty from tri_tm_so_order_line sol left join tri_tm_so_order b2 on b2.header_id = sol.header_id where b2.order_number in ( select b2_1.so_no from tri_in_order_line b2_1 where b2_1.order_no = '" + order_no + "' ) group by b2.order_number ) b3 on t1.so_no = b3.order_number";
        var soRows = $.jdbcTemplate.queryForList(so_sql); // 查询数据
        common.getLogger("***日志示例***").info("soRows:" + common.toJson(soRows));
        soRows.forEach(function (soRow) {
            if (!soRow.so_qty) {
                resultMap.sucess = false;
                resultMap.message += common.messageTransport($, "message.so_qty_check.so_exists", [soRow.so_no], "未找到SO[{0}]。");
            } else if (soRow.so_qty < soRow.order_qty) {
                resultMap.sucess = false;
                resultMap.message += common.messageTransport($, "message.so_qty_check.so_over", [soRow.so_no], "SO[{0}]数量超发。");
            }
        });
      }
    }


    return resultMap;
}

// 订单行batch是否重复
common.order_batch_check = function ($, order_no) {
    var resultMap = common.hashMap();
    resultMap.sucess = true;
    resultMap.message = "";
    var sql = "select line.lot_no,count(1) c1 from tri_in_order_line line left join tri_in_order head on head.id=line.order_id left join tri_md_product pd on line.product = pd.code where pd.category1 like '%组件%' and (head.status in ('Released','Loading','Loaded') and head.lane_type in('Outboud','direct') and line.lot_no in (select b1.lot_no from tri_in_order_line b1 where b1.order_no='" + order_no + "')) or line.order_no='" + order_no + "' group by line.lot_no having count(1)>1";
    // common.getLogger("***日志***").info("sql:" + sql);
    var rows = $.jdbcTemplate.queryForList(sql); // 查询数据
    if (rows.size() > 0) {
        resultMap.sucess = false;
        resultMap.message = common.messageTransportArgs($, "message.in_order_release_common.db_batch_repeat_check", "batch[{0}]重复。", [rows[0].lot_no]);
    }
    return resultMap;
}

// 欧洲订单发放公共方法。1.已经配置了接口的将通过接口推送；2.所有发放的订单都会发送邮件
common.in_order_release_common = function ($, row, response) {
  var otmHost = common.get_preference($, "Phase5Host", "");
    if (!response) {
        response = new ResponseData();
    }
    if ((row.agent_name || "") == "") {
        throw common.messageTransport($, "message.in_order_release.agent_check", "未填写承运商，不能发放。")
    }
    var resultMap = common.hashMap();
    resultMap.sucess = true;
    resultMap.message = "";
    //  去除柜号重复校验
    // if (row.lane_type == "direct" || row.lane_type == "Outbound") {
    //     var batch_check_map = common.order_batch_check($, row.order_no);
    //     logmsg("==========batch_check_map======1==========" + batch_check_map)
    //     if (!batch_check_map.sucess) {
    //       logmsg("==========batch_check_map======2==========" + batch_check_map)
    //         return batch_check_map;
    //     }
    // }
    //so校验提前，不放置在发送接口模块
    // if (otmHost.indexOf('otms.trinasolar')>=0) {
    //   //生产环境才调用
    //   if (row.lane_type == 'direct' || (row.channel != 'RMA' && row.lane_type == 'Outbound')) {// 直发、出库非RMA进行SO校验
    //     var so_check_map = common.order_so_qty_check($, row.order_no);
    //     logmsg("==========so_check_map======1==========" + so_check_map)
    //     if (!so_check_map.sucess) {
    //       logmsg("==========so_check_map======2==========" + so_check_map)
    //       return so_check_map;
    //     }
    //   }
    // }
    // var testMap = common.hashMap();
    // testMap.sucess = false;
    // testMap.message = "111";
    // return testMap;
    // 根据承运商判断，该承运商是否进行了接口对接，目前仅海航进行了对接
    var sys_line_cfg = common.external_interface_send_check($, "order_release", row.agent_name);
    if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release") {//接口发放
        common.order_push_hih($, row, response);
    } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_es") {//接口发放
        common.order_push_es($, row, response);
    } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_vmr") {
        common.order_push_vmr($, row, response);
    } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_oocl") {
        common.order_push_oocl($, row, response);
    } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_gdits") {
        common.order_push_gdits($, row, response);
    } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_odin_outbound") {
        common.order_push_odin($, row, response);
    }else {//TMS内发放
        var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "NoNeedSync").set("agent_sys", "EUTMS").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
    }
    logmsg("==========send_release_email_to_carrier==========1=========")
    return resultMap;
}

// 订单查询订单发放按钮点击方法。1.调用欧洲订单发放公共方法；2.出库订单会判断生成调拨订单并发放。
actions.in_order_release = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var otmHost = common.get_preference($, "Phase5Host", "");

    //=======查询用户信息、邮箱=======
    var userMap = common.hashMap();
    var usetList = $.queryService.select("user").findAll()
    usetList.forEach(function(usr){
       userMap.put(usr.common_name,usr.email);
    })
    //====查询所有邮箱组信息=======
    var workMap= common.hashMap();
    var emailGroup = $.queryService.select("eu_email_group").findAll();
    emailGroup.forEach(function(gp){
      var list = common.arrayList();
      if (workMap[gp.work_group]) {
        list = workMap[gp.work_group];
      }
      if (!common.isNullOrEmpty(gp.email)) {
        var gpEmailList = gp.email.toString().split(',')
        list.addAll(gpEmailList);
      }
       workMap.put(gp.work_group,list);
    })

    rows.forEach(function (row) {
      var emailD = userMap.get(row.owner);//获取邮箱
      //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        throw "Owner["+ row.owner +"]对应邮箱不存在!";
      }

      if (otmHost.indexOf('otms.trinasolar')>=0) {
        //生产环境才调用
        if (row.lane_type == 'direct' || (row.channel != 'RMA' && row.lane_type == 'Outbound')) {// 直发、出库非RMA进行SO校验
          var so_check_map = common.order_so_qty_check($, row.order_no);
          logmsg("==========so_check_map======1==========" + so_check_map)
          if (!so_check_map.sucess) {
            logmsg("==========so_check_map======2==========" + so_check_map)
            throw so_check_map.message;
          }
        }
      }
    })

    rows.forEach(function (row) {
      row.is_can_direct = '1';
      var resultMap = common.in_order_release_common($, row, response);
      if (resultMap.sucess) {
          if (row.lane_type == "Outbound") {
            if (otmHost.indexOf('otms.trinasolar')>=0) {
              //生产环境才调用
              common.gen_transfer_order($, row, response);
            }
          }
      }
      else {
          throw resultMap.message;
      }
      // common.send_release_email_to_carrier($, row);
      $.queryService.createUpdate("in_order").set("is_can_direct", "1").eq("id", row.id).update();//更新是否可生成直发客户的运单

    });

    //其他逻辑处理完成，统一发送邮件
    var successNoList = common.arrayList();
    var failNoList = common.arrayList();
    rows.forEach(function(row){
      var returnMap = common.hashMap();
      var emailFlag = '0';
      var emailD = userMap.get(row.owner);//获取邮箱
      //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        throw "Owner["+ row.owner +"]对应邮箱不存在!";
      }
      if(row.lane_type=="Outbound" && row.business_type=="Sales"){
        returnMap =  common.eu_order_send_email($, row, emailD, workMap, null, null, null, null, null, null);//调用发送邮件公共方法
        emailFlag = returnMap.emailFlag

      }else if(row.lane_type=="direct" && row.business_type=="Sales"){
        //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
        //渠道为分销、直销--hss 20250401
        if( row.channel=="DISTRIBUTION" || row.channel=="UTILITY"){
          returnMap = common.eu_order_send_email($, row, emailD, workMap, null, null, null, null, null, null);
          emailFlag = returnMap.emailFlag
        }
      }else if (row.lane_type=="Inbound") {
        returnMap = common.eu_inbound_order_send_email($, row, null, null);
        emailFlag = returnMap.emailFlag
      }
      $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", row.id).update();

      if (returnMap.returnFlag == 'S') {
        successNoList.add(row.order_no)
      }else {
        failNoList.add(row.order_no)
      }
    })

   //返回信息
   // response.code = "refresh";
   // response.message = common.messageTransport($, "common.message.success", "操作完成");
   response.code = "refresh";
   if (successNoList.length > 0 && failNoList.length <= 0) {
     response.message = common.messageTransport($, "common.message.success", "操作完成");
   }else if (successNoList.length > 0 && failNoList.length > 0) {
     response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
   }else {
     response.message = '订单'+ failNoList +'发送邮件失败';
   }
}

// 订单详情页面订单发放按钮点击方法
actions.in_order_page_release = function ($, namespace, request, response) {
    actions.save_order($, namespace, request, response);
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row1) {
        var row = row1.header;
        if ((row.agent_name || "") == "") {
            throw common.messageTransport($, "message.in_order_release.agent_check", "未填写承运商，不能发放。")
        }
        var resultMap = common.order_so_qty_check($, row.order_no);
        if (!resultMap.sucess) {
            throw resultMap.message;
        }
        // 根据承运商判断，该承运商是否进行了接口对接，目前仅海航进行了对接
        var sys_line_cfg = common.external_interface_send_check($, "order_release", row.agent_name);
        if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release") {//接口发放
            common.order_push_hih($, row, response);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_es") {//接口发放
            common.order_push_es($, row, response);
        }
        else {// 发放时不推送接口，直接修改订单状态
            var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;
            $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "NoNeedSync").set("agent_sys", "EUTMS").eq("id", row.id).update();//更新订单信息
        }
        common.send_release_email_to_carrier($, row);
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 推送订单给海航(HIH)-使用adapter
common.order_push_hih = function ($, row, response) {
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    // 查找提单附件
    var blArr = $.jdbcTemplate.queryForList("select * from tri_in_bl_attachment where bl_no in (select bl_no from tri_in_order_line b1 where b1.order_no='" + row.order_no + "')"); // 查询数据
    row.blArr = blArr;
    var httpRequestResult;
    var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;
    try {
        httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", row);
    }
    catch (e) {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败：" + e.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.push_interface_fail", "接口推送失败");
        return;
    }
    // var repData = httpRequestResult.bodyText();
    var jsonObj = JSON.parse(httpRequestResult);
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "Synchronized").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送成功").eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    } else {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送失败，供应商系统给出的提示：{0}", [jsonObj.message]);
        return;
    }
}

// 订单撤销发放
actions.in_order_cancel = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = request.body.aux;
    var comments = aux.comments;

    //=======查询用户信息、邮箱=======
    var userMap = common.hashMap();
    var usetList = $.queryService.select("user").findAll()
    usetList.forEach(function(usr){
       userMap.put(usr.common_name,usr.email);
    })
    //====查询所有邮箱组信息=======
    var workMap= common.hashMap();
    var emailGroup = $.queryService.select("eu_email_group").findAll();
    emailGroup.forEach(function(gp){
      var list = common.arrayList();
      if (workMap[gp.work_group]) {
        list = workMap[gp.work_group];
      }
      if (!common.isNullOrEmpty(gp.email)) {
        var gpEmailList = gp.email.toString().split(',')
        list.addAll(gpEmailList);
      }
       workMap.put(gp.work_group,list);
    })

    rows.forEach(function (row) {
      var emailD = userMap.get(row.owner);//获取邮箱
      //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        throw "Owner["+ row.owner +"]对应邮箱不存在!";
      }
    })

    rows.forEach(function (row) {
      row.is_can_direct = '1';
      common.order_push_cancel_common($, row, response);
      if (row.lane_type == "Outbound") {
          common.cancel_transfer_order($, row, response);
      }
      $.queryService.createUpdate("in_order").set("is_can_direct", "0").eq("id", row.id).update();//更新是否可生成直发客户的运单
    });

    //其他逻辑处理完成，统一发送邮件
    var successNoList = common.arrayList();
    var failNoList = common.arrayList();
    rows.forEach(function(row){
      var returnMap = common.hashMap();
      var emailFlag = '1';
      var emailD = userMap.get(row.owner);//获取邮箱
      if(row.lane_type=="Outbound" && row.business_type=="Sales"){
        //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
        // if(common.isNullOrEmpty(emailD) && row.lane_type=="Outbound"){
        //   throw "Owner["+ row.owner +"]对应邮箱不存在!";
        // }
        row.comments = !common.isNullOrEmpty(comments) ? comments : row.comments;
        returnMap = common.eu_order_send_email($, row, emailD, workMap, 'Y', null, null, null, null, comments);//调用发送邮件公共方法
        emailFlag = returnMap.emailFlag

      }else if(row.lane_type=="direct" && row.business_type=="Sales"){
        //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
        //渠道为分销、直销--hss 20250401
        row.comments = !common.isNullOrEmpty(comments) ? comments : row.comments;
        if( row.channel=="DISTRIBUTION" || row.channel=="UTILITY"){
          returnMap = common.eu_order_send_email($, row, emailD, workMap, 'Y', null, null, null, null, comments);
          emailFlag = returnMap.emailFlag
        }
      }else if (row.lane_type=="Inbound") {
        row.comments = !common.isNullOrEmpty(comments) ? comments : row.comments;
        returnMap = common.eu_inbound_order_send_email($, row, 'Y', comments);
        emailFlag = returnMap.emailFlag
      }
      $.queryService.createUpdate("in_order").set("email_flag", emailFlag).set("comments", comments).eq("id", row.id).update();
      $.queryService.createUpdate("in_order_line").eq("order_id", row.id).set("is_delete", null).update();
      $.queryService.delete("in_order_line_delete").eq("order_id", row.id).execute();
      if (returnMap.returnFlag == 'S') {
        successNoList.add(row.order_no)
      }else {
        failNoList.add(row.order_no)
      }
    })

    //返回信息
    // response.code = "refresh";
    // response.message = common.messageTransport($, "common.message.success", "操作完成");
    response.code = "refresh";
    if (successNoList.length > 0 && failNoList.length <= 0) {
      response.message =common.messageTransport($, "common.message.success", "操作完成");
    }else if (successNoList.length > 0 && failNoList.length > 0) {
      response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
    }else {
      response.message = '订单'+ failNoList +'发送邮件失败';
    }
}

// 订单撤销发放公共方法
common.order_push_cancel_common = function ($, row, response) {
    if (row.agent_sys_status == "NoNeedSync" || row.agent_sys_status == "SyncFailed") {// 无需同步、同步失败 时不需要调用接口
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", "").set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        common.send_cancel_release_email_to_carrier($, row);
    } else if (row.agent_sys_status == "Synchronized") {

        var sys_line_cfg = common.external_interface_send_check($, "order_release", row.agent_name);
        if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release") {//接口发放
            common.order_push_hih_revocation($, row, response);
            common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_es") {//接口发放
            common.order_push_es_cancel($, row, response);
            common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_vmr") {//接口发放
            common.order_push_vmr_cancel($, row, response);
            common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_oocl") {//接口发放
            common.order_push_oocl_cancel($, row, response);
            common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_gdits") {//接口发放
            common.order_push_gdits_cancel($, row, response);
            common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_odin_outbound") {//接口发放
            common.order_push_odin_cancel($, row, response);
            common.send_cancel_release_email_to_carrier($, row);
        }else {
            // throw common.messageTransportArgs($, "message.order_push.revocation_docking_carrier", "未对接承运商{0}，不能撤销推送。", [row.agent_name]);
        }

    }
    else {
        throw common.messageTransport($, "message.in_order_cancel.agent_sys_status_check", "同步货代系统状态非已同步、同步失败、无需同步，不需要撤销发放。");
    }
}

// 推送撤销订单给海航(HIH)
common.order_push_hih_revocation = function ($, row, response) {
    row.isDelete = "1";//删除标志为1-删除
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release", row);
    // 更新货代同步标志为未同步
    var jsonObj = JSON.parse(httpRequestResult);
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_success", "推送撤销发运成功")).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        // 更新订单行的已发货数量=0
        // lines.forEach(function (line) {
        //     $.queryService.createUpdate("in_order_line").set("last_update_date", $.now()).set("released_qty", 0).eq("id", line.id).update();//更新订单信息
        // });
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
    } else {//不管撤销同步接口失败与否，都标记为未发放
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_fail", "推送撤销发运失败，承运商系统返回信息：") + jsonObj.message.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送撤销发运失败，承运商系统返回信息：{0}", [jsonObj.message]);
        return;
    }
}

// 推送订单给海航(HIH)时将订单的map转换为json，在adapter接口配置中使用
common.order_data_toJson = function ($, request, data) {
    var token = "Bearer " + common.getHIHToken($);
    // var down_api = $.getStringPreference("Phase5Host", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // common.getLogger("***日志示例***").info("down_api:"+down_api);
    var down_api = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // var bodyArray = common.arrayList();
    // datas.forEach(function (data) {
    var row = common.hashMap();
    row.isCanDirect = data.isCanDirect;
    row.isDelete = data.isDelete;
    row.orderNo = data.order_no;
    row.incoTerm = data.inco_term;
    row.customerPiNo = data.customer_pi_no;
    row.customerName = data.customer_name;
    row.orderType = data.order_type;
    row.businessType = data.business_type;
    row.laneType = data.lane_type;
    row.owner = data.owner;
    row.agentName = data.agent_name;
    row.channel = data.channel;
    row.totalQty = data.total_qty;
    row.totalVolumn = data.total_volumn;
    row.totalWeight = data.total_weight;
    row.totalMw = data.total_mw;
    row.sourceLocationName = data.source_location_name;
    row.sourceStockCode = data.sour_stock_code;
    row.sourcePortCode = data.source_port_code;
    row.sourLocationType = data.sour_location_type;
    row.sourLocationCountry = data.sour_location_country;
    row.sourLocationPostal = data.sour_location_postal;
    row.sourLocationDescription = data.sour_location_description;
    row.destLocationName = data.dest_location_name;
    row.destStockCode = data.dest_stock_code;
    row.destLocationCountry = data.dest_location_country;
    row.destLocationPostal = data.dest_location_postal;
    row.destLocationDescription = data.dest_location_description;
    row.destLocationContact = data.dest_location_contact;
    row.destLocationContactTel = data.dest_location_contact_tel;
    row.destLocationContactEmail = data.dest_location_contact_email;
    row.ownerRemark = data.owner_remark;
    //RMA
    row.SNID = data.rma_sn_id;
    row.RMANo = data.rma_no;
    row.destLocationContact2 = data.rma_dest_contact2;
    row.destLocationContact3 = data.rma_dest_contact3;
    row.CsCode = data.rma_cs_code;
    var lineArray = common.arrayList();
    data.lines.forEach(function (line) {
        var line_row = common.hashMap();
        line_row.orderLineNo = line.order_line_no;
        line_row.requestReleaseDate = common.dateFormart(line.request_release_date, "yyyy-mm-dd hh:mi:ss");
        line_row.releasesBatch = line.releases_batch;
        line_row.lotNo = line.lot_no;
        line_row.soNo = line.so_no;
        line_row.soLineNo = line.so_line_no;
        line_row.product = line.product;
        line_row.productCategory1 = line.product_category1;
        line_row.productCategory2 = line.product_category2;
        line_row.productCategory3 = line.product_category3;
        line_row.power = line.power;
        line_row.pallets = line.pallets;
        line_row.qtyPerPallet = line.qty_per_pallet;
        line_row.qty = line.qty;
        line_row.lineMw = line.line_mw;
        line_row.weight = line.weight;
        line_row.volumn = line.volumn;
        line_row.soTax = line.so_tax;
        line_row.location = line.location;
        line_row.watts = line.watts;
        line_row.opiNo = line.inter_company_po;
        line_row.shipLine = line.ship_line;
        line_row.shipName = line.ship_name;
        line_row.voyageNumber = line.voyage_number;
        line_row.blNo = line.bl_no;
        line_row.bookingNo = line.booking_no;
        line_row.containerNo = line.container_no;
        line_row.sealNo = line.seal_no;
        line_row.originalETA = common.dateFormart(line.original_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.latestETA = common.dateFormart(line.latest_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.portOfSourceLocationCode = line.cn_source_port_code;
        line_row.portOfSourceLocationName = line.cn_source_port_name;
        line_row.SourcePortEtd = common.dateFormart(line.source_port_etd, "yyyy-mm-dd hh:mi:ss");
        line_row.SourcePortAtd = common.dateFormart(line.source_port_atd, "yyyy-mm-dd hh:mi:ss");
        line_row.WorkOrderID = line.rma_work_order_id;
        line_row.ReservationNo = line.rma_reservation_no;
        line_row.StockType = line.rma_stock_type;
        line_row.Whseid = line.rma_whseid;
        line_row.Currency = line.rma_currency;
        line_row.Amount = line.rma_amount;
        lineArray.add(line_row);
    });
    row.tmsOrderDetailItemList = lineArray;
    var attachmentArray = common.arrayList();
    data.attachments.forEach(function (attachment) {
        if (attachment.attachment) {
            var file_list = attachment.attachment.split("|");
            file_list.forEach(function (file) {
                var attachment_row = common.hashMap();
                attachment_row.attachmentLineNo = attachment.attachment_line_no;
                attachment_row.attachmentType = attachment.attachment_type;
                var file_split = file.split("=");
                attachment_row.attachment = down_api + file_split[1];
                attachmentArray.add(attachment_row);
            });
        }

    });
    if (data.blArr) {
        data.blArr.forEach(function (attachment) {
            if (attachment.attachment) {
                var file_list = attachment.attachment.split("|");
                file_list.forEach(function (file) {
                    var attachment_row = common.hashMap();
                    attachment_row.attachmentLineNo = attachment.bl_no;
                    attachment_row.attachmentType = attachment.attachment_type;
                    var file_split = file.split("=");
                    attachment_row.attachment = down_api + file_split[1];
                    attachmentArray.add(attachment_row);
                });
            }
        });
    }
    if (attachmentArray.size() > 0) {
        row.orderAttachmentList = attachmentArray;
    }
    if (attachmentArray.size() > 0) {
        row.tmsOrderAttachmentItemList = attachmentArray;
    }
    request.bodyText(common.toJson(row), "application/json").header("Authorization", token);
}

// 推送订单给ES
common.order_push_es = function ($, row, response) {
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    // 查找提单附件
    var blArr = $.jdbcTemplate.queryForList("select * from tri_in_bl_attachment where bl_no in (select bl_no from tri_in_order_line b1 where b1.order_no='" + row.order_no + "')"); // 查询数据
    row.blArr = blArr;
    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_es").find(); // 查询数据
    var body_json = common.order_data_toJson_es_http($, row)
    var appKey = common.get_preference($, "ESappKey", "aaaa");
    var appSecret = common.get_preference($, "ESappSecret", "aaaa");

    var dt = common.dateFormart((new Date()), "yyyy-mm-dd hh:mi:ss");
    var sign = common.getSignMD5(body_json + appSecret + dt);

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("appKey", appKey).header("requestDate", dt).header("signature", sign).bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    // common.getLogger("***日志示例***").info("httpRequestResult:" + httpRequestResult);
    // var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release_es", row);
    // var repData = httpRequestResult.bodyText();
    var jsonObj = JSON.parse(httpRequestResult);
    var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "Synchronized").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送成功").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送失败，供应商系统给出的提示：{0}", [jsonObj.message]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_es", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_es","欧洲订单发放-EASYSENT",body_json,httpRequestResult,"EASYSENT")
}

// 推送撤销订单给ES
common.order_push_es_cancel = function ($, row, response) {
    row.isDelete = "1";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;

    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_es").find(); // 查询数据
    var body_json = common.order_data_toJson_es_http($, row)
    var appKey = common.get_preference($, "ESappKey", "aaaa");
    var appSecret = common.get_preference($, "ESappSecret", "aaaa");

    var dt = common.dateFormart((new Date()), "yyyy-mm-dd hh:mi:ss");
    var sign = common.getSignMD5(body_json + appSecret + dt);

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("appKey", appKey).header("requestDate", dt).header("signature", sign).bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    var jsonObj = JSON.parse(httpRequestResult);

    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_success", "推送撤销发运成功")).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_fail", "推送撤销发运失败，承运商系统返回信息：") + jsonObj.message.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送撤销发运失败，承运商系统返回信息：{0}", [jsonObj.message]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_es", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_es","欧洲订单发放-EASYSENT",body_json,httpRequestResult,"EASYSENT")
}

// 推送订单发放邮件给承运商
common.send_release_email_to_carrier = function ($, row) {
  logmsg("=======send_release_email_to_carrier=====")
    if (row) {
      //ES的入库取固定邮箱
      var tos = common.arrayList();//收件人邮箱列表
      if (row.lane_type == 'Inbound' && row.agent_name == 'EASYSENT') {
        tos.add("inbound@sunbirdlogistics.com");
      }else if (row.lane_type == 'Outbound' && row.agent_name == 'EASYSENT') {
        tos.add("ops@sunbirdlogistics.com");
      }else {
        var agent_users = $.queryService.select("user").eq("carrier", row.agent_id).findAll(); // 查询数据
        logmsg("=======agent_users.length=====" + agent_users.length)
        agent_users.forEach(function (agent_user) {
            if (agent_user.email) {
                tos.add(agent_user.email);// 添加收件人邮箱
            }
        });
      }
        if (tos.size() > 0) {
            var title = "天合光能订单【" + row.order_no + "】已发放";// 邮件标题
            var email_code = "eu_email_account";// 邮件发送配置
            var tms_url = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
            var content = '<p>' + row.agent_name + '：</p><p><br/></p><p>&nbsp; &nbsp; 您好！你公司的订单【' + row.order_no + '】已发放，可通过链接：【' + tms_url + '/#/l/in_order_search】，登录天合光能TMS系统，了解详情。</p><p><br/></p><p  style="text-align: right;">发件人：天合光能TMS团队</p><hr/><p/><span style="font-size: 14px; color: #0070C0;">温馨提示：此邮件为系统自动发出，请勿直接回复，如有问题可与您专属对接人联系。</span></p>';// 邮件内容设置
            messageEmailService.send(title, content, tos, null, email_code);//标题、内容、收件人、附件、消息配置代码
        }
    }
}

// 推送订单撤销邮件给承运商
common.send_cancel_release_email_to_carrier = function ($, row) {
    if (row) {
      var tos = common.arrayList();//收件人邮箱列表
      if (row.lane_type == 'Inbound' && row.agent_name == 'EASYSENT') {
        tos.add("inbound@sunbirdlogistics.com");
      }else if (row.lane_type == 'Outbound' && row.agent_name == 'EASYSENT') {
        tos.add("ops@sunbirdlogistics.com");
      }else {
        var agent_users = $.queryService.select("user").eq("carrier", row.agent_id).findAll(); // 查询数据
        agent_users.forEach(function (agent_user) {
            if (agent_user.email) {
                tos.add(agent_user.email);// 添加收件人邮箱
            }
        });
      }
        if (tos.size() > 0) {
            var title = "天合光能订单【" + row.order_no + "】已撤销";// 邮件标题
            var email_code = "eu_email_account";// 邮件发送配置
            var tms_url = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
            var content = '<p>' + row.agent_name + '：</p><p><br/></p><p>&nbsp; &nbsp; 您好！你公司的订单【' + row.order_no + '】已撤销，可通过链接：【' + tms_url + '/#/l/in_order_search】，登录天合光能TMS系统，了解详情。</p><p><br/></p><p  style="text-align: right;">发件人：天合光能TMS团队</p><hr/><p/><span style="font-size: 14px; color: #0070C0;">温馨提示：此邮件为系统自动发出，请勿直接回复，如有问题可与您专属对接人联系。</span></p>';// 邮件内容设置
            messageEmailService.send(title, content, tos, null, email_code);//标题、内容、收件人、附件、消息配置代码
        }
    }
}

// 推送订单给VanMoer
common.order_push_vmr = function ($, row, response) {
  logmsg("========order_push_vmr========start========")
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    // 查找提单附件
    var blArr = $.jdbcTemplate.queryForList("select * from tri_in_bl_attachment where bl_no in (select bl_no from tri_in_order_line b1 where b1.order_no='" + row.order_no + "')"); // 查询数据
    row.blArr = blArr;
    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_vmr").find(); // 查询数据
    var body_json = common.order_data_toJson_es_http($, row)
    var appKey = common.get_preference($, "VMRappKey", "aaaa");
    var authorization = common.get_eu_vmr_interface_token($);
    // logmsg("========release=====authorization=============" + authorization)
    // logmsg("========release=====adapt_url.url=============" + adapt_url.url)
    // throw '111111';

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("Ocp-Apim-Subscription-Key", appKey).header("Authorization", authorization).bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    logmsg("========release=====httpRespone=============" + httpRespone)
    logmsg("========release=====httpRequestResult=============" + httpRequestResult)

    var jsonObj = JSON.parse(httpRequestResult);
    logmsg("========release=====common.toJson(jsonObj)=============" + common.toJson(jsonObj))
    // flag = false;
    // if (common.isNullOrEmpty(httpRequestResult)) {
    //   flag = true;
    // }
    // logmsg("========release=====flag=============" + flag)
    var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "Synchronized").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送成功").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        // $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：【none】").eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送失败，供应商系统给出的提示：{0}", ["【none】"]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_vmr", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_vmr","欧洲订单发放-VMR",body_json,jsonObj,"VMR")
  logmsg("========order_push_vmr========end========")
}

common.get_eu_vmr_interface_token = function ($) {
  var scope = common.get_preference($, "VMRscope", "aaaa");
  var grant_type = common.get_preference($, "VMRgrantType", "aaaa");
  var client_id = common.get_preference($, "VMRclientId", "aaaa");
  var client_secret = common.get_preference($, "VMRclientSecret", "aaaa");
  var getTokenUrl = common.get_preference($, "VMRgetTokenUrl", "aaaa");
  var authorization = '';

  var getTokenMap = common.hashMap();
  getTokenMap.put("scope",scope);
  getTokenMap.put("grant_type",grant_type);
  getTokenMap.put("client_id",client_id);
  getTokenMap.put("client_secret",client_secret);
  var body_json = common.toJson(getTokenMap);
  var httpRespone = HTTPREQUEST.get(getTokenUrl).header("Content-Type", "application/x-www-form-urlencoded")
                                                .form("scope", scope)
                                                .form("grant_type", grant_type)
                                                .form("client_id", client_id)
                                                .form("client_secret", client_secret)
                                                .timeout(900000).send();
  // .header("scope", scope).header("grant_type", grant_type).header("client_id", client_id).header("client_secret", client_secret)
  var httpRequestResult = httpRespone.bodyText();
  var jsonObj = JSON.parse(httpRequestResult);
  if (!common.isNullOrEmpty(jsonObj.error)) {
    throw '获取Van Moer接口token失败'
  }else {
    authorization = jsonObj.token_type + ' ' + jsonObj.access_token
  }
  return authorization;
  logmsg("========VMR_TOKEN=====httpRequestResult=============" + httpRequestResult)
}


// 推送撤销订单给VanMoer
common.order_push_vmr_cancel = function ($, row, response) {
  logmsg("========releaseCancel=====order_push_vmr_cancel=====start========")
    row.isDelete = "1";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;

    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_vmr").find(); // 查询数据
    var body_json = common.order_data_toJson_es_http($, row)
    var appKey = common.get_preference($, "VMRappKey", "aaaa");
    var authorization = common.get_eu_vmr_interface_token($);
    logmsg("========releaseCancel=====authorization=============" + authorization)

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("Ocp-Apim-Subscription-Key", appKey).header("Authorization", authorization).bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    logmsg("========releaseCancel=====httpRespone=============" + httpRespone)
    logmsg("========releaseCancel=====httpRequestResult=============" + httpRequestResult)
    var jsonObj = JSON.parse(httpRequestResult);
    logmsg("========release=====common.toJson(jsonObj)=============" + common.toJson(jsonObj))
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    // flag = false;
    // if (common.isNullOrEmpty(httpRequestResult)) {
    //   flag = true;
    // }
    // logmsg("========release=====flag=============" + flag)
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_success", "推送撤销发运成功")).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_fail", "推送撤销发运失败，承运商系统返回信息：") + jsonObj.message.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送撤销发运失败，承运商系统返回信息：{0}", [jsonObj.message]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_vmr", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_vmr","欧洲订单发放-VMR",body_json,jsonObj,"VMR")
}


// 推送订单给oocl
common.order_push_oocl = function ($, row, response) {
  logmsg("========order_push_oocl========start========")
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    // 查找提单附件
    var blArr = $.jdbcTemplate.queryForList("select * from tri_in_bl_attachment where bl_no in (select bl_no from tri_in_order_line b1 where b1.order_no='" + row.order_no + "')"); // 查询数据
    row.blArr = blArr;
    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_oocl").find(); // 查询数据
    var body_json = common.order_data_toJson_oocl_http($, row)
    var company_name = common.get_preference($, "OOCLcompanyName", "aaaa");
    var int_flow = common.get_preference($, "OOCLintFlow", "aaaa");
    var authorization = common.get_eu_oocl_interface_token($);
    logmsg("========release=====authorization=============" + authorization)
    logmsg("========release=====adapt_url.url=============" + adapt_url.url)
    // throw '111111';

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("company_name", company_name).header("int_flow", int_flow).header("Authorization", authorization).bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    logmsg("========release=====httpRespone=============" + httpRespone)
    logmsg("========release=====httpRequestResult=============" + httpRequestResult)

    var flag = false;
    var errorMsg = 'none'
    if (!common.isNullOrEmpty(httpRequestResult)) {
      var jsonObj = JSON.parse(httpRequestResult);
      if (jsonObj.code == '200') {
        flag = true;
      }else {
        errorMsg = jsonObj.message;
      }
    }
    logmsg("========release=====flag=============" + flag)
    var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    if (flag) {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "Synchronized").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送成功").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        // $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：【"+ errorMsg +"】").eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送失败，供应商系统给出的提示：{0}", [errorMsg]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_oocl", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_oocl","欧洲订单发放-OOCL",body_json,httpRequestResult,"OOCL")
  logmsg("========order_push_oocl========end========")
}

common.get_eu_oocl_interface_token = function ($) {
  var client_id = common.get_preference($, "OOCLclientId", "aaaa");
  var client_secret = common.get_preference($, "OOCLclientSecret", "aaaa");
  var grant_type = common.get_preference($, "OOCLgrantType", "aaaa");
  var getTokenUrl = common.get_preference($, "OOCLgetTokenUrl", "aaaa");
  var authorization = '';

  var getTokenMap = common.hashMap();
  getTokenMap.put("client_id",client_id);
  getTokenMap.put("grant_type",grant_type);
  getTokenMap.put("client_secret",client_secret);
  var body_json = common.toJson(getTokenMap);
  logmsg("========OOCL_TOKEN=====getTokenUrl=============" + getTokenUrl)
  logmsg("========OOCL_TOKEN=====grant_type=============" + grant_type)
  logmsg("========OOCL_TOKEN=====client_id=============" + client_id)
  logmsg("========OOCL_TOKEN=====client_secret=============" + client_secret)
  var httpRespone = HTTPREQUEST.post(getTokenUrl).header("Content-Type", "application/x-www-form-urlencoded")
                                                .form("grant_type", grant_type)
                                                .form("client_id", client_id)
                                                .form("client_secret", client_secret)
                                                .timeout(900000).send();
  // .header("scope", scope).header("grant_type", grant_type).header("client_id", client_id).header("client_secret", client_secret)
  var httpRequestResult = httpRespone.bodyText();
  logmsg("========OOCL_TOKEN=====httpRequestResult=============" + httpRequestResult)
  var jsonObj = JSON.parse(httpRequestResult);
  logmsg("========OOCL_TOKEN=====jsonObj=============" + jsonObj)
  if (!common.isNullOrEmpty(jsonObj.error)) {
    throw '获取OOCL接口token失败'
  }else {
    authorization = jsonObj.token_type + ' ' + jsonObj.access_token
  }
  return authorization;
}


// 推送撤销订单给oocl
common.order_push_oocl_cancel = function ($, row, response) {
  logmsg("========releaseCancel=====order_push_oocl_cancel=====start========")
    row.isDelete = "1";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;

    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_oocl").find(); // 查询数据
    var body_json = common.order_data_toJson_oocl_http($, row)
    var company_name = common.get_preference($, "OOCLcompanyName", "aaaa");
    var int_flow = common.get_preference($, "OOCLintFlow", "aaaa");
    var authorization = common.get_eu_oocl_interface_token($);
    logmsg("========releaseCancel=====authorization=============" + authorization)

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("company_name", company_name).header("int_flow", int_flow).header("Authorization", authorization).bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    // logmsg("========releaseCancel=====httpRespone=============" + httpRespone)
    // logmsg("========releaseCancel=====httpRequestResult=============" + httpRequestResult)

    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    var flag = false;
    var errorMsg = 'none'
    if (!common.isNullOrEmpty(httpRequestResult)) {
      var jsonObj = JSON.parse(httpRequestResult);
      if (jsonObj.code == '200') {
        flag = true;
      }else {
        errorMsg = jsonObj.message;
      }
    }
    // logmsg("========release=====flag=============" + flag)
    // logmsg("========release=====errorMsg=============" + errorMsg)
    if (flag) {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_success", "推送撤销发运成功")).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_fail", "推送撤销发运失败，承运商系统返回信息：") + errorMsg.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送撤销发运失败，承运商系统返回信息：{0}", [errorMsg]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_oocl", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_oocl","欧洲订单发放-OOCL",body_json,httpRequestResult,"OOCL")
}

//删除柜明细并通知承运商-弃用
actions.deleteInOrderLineAndInterface = function ($, namespace, request, response) {
  var otmHost = common.get_preference($, "Phase5Host", "");
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var remark = aux.remark;
  var successList = common.arrayList();
  var successList1 = common.arrayList();
  var failList = common.arrayList();

  //=======查询用户信息、邮箱=======
  var userMap = common.hashMap();
  var usetList = $.queryService.select("user").findAll()
  usetList.forEach(function(usr){
     userMap.put(usr.common_name,usr.email);
  })
  //====查询所有邮箱组信息=======
  var workMap= common.hashMap();
  var emailGroup = $.queryService.select("eu_email_group").findAll();
  emailGroup.forEach(function(gp){
    var list = common.arrayList();
    if (workMap[gp.work_group]) {
      list = workMap[gp.work_group];
    }
    if (!common.isNullOrEmpty(gp.email)) {
      var gpEmailList = gp.email.toString().split(',')
      list.addAll(gpEmailList);
    }
     workMap.put(gp.work_group,list);
  })

  //1、将勾选的订单行进行分组并校验
  var lineDataByOrder = common.hashMap();
  for (var i = 0; i < rows.length; i++) {
    if (!lineDataByOrder[rows[i].order_no]) {
      //1.1、查询订单信息
      var inOrderData = $.queryService.select("in_order").eq("order_no", rows[i].order_no).find();
      if (common.isNullOrEmpty(inOrderData)) {
        throw '查询不到订单['+ rows[i].order_no +']，请刷新后重试或联系管理员处理'
      }else {
        //owner邮箱校验
        var emailD = userMap.get(inOrderData.owner);//获取邮箱
        //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
        if(common.isNullOrEmpty(emailD) && rows[i].lane_type != 'Inbound'){
          throw "订单["+ inOrderData.order_no +"]的Owner["+ inOrderData.owner +"]对应邮箱不存在!";
        }
        //so校验
        if (otmHost.indexOf('otms.trinasolar')>=0) {
          //生产环境才调用
          if (rows[i].lane_type == 'direct' || (rows[i].channel != 'RMA' && rows[i].lane_type == 'Outbound')) {// 直发、出库非RMA进行SO校验
            var so_check_map = common.order_so_qty_check($, rows[i].order_no);
            logmsg("==========so_check_map======1==========" + so_check_map)
            if (!so_check_map.sucess) {
              logmsg("==========so_check_map======2==========" + so_check_map)
              throw so_check_map.message;
            }
          }
        }
        //1.2、根据订单查询运单信息
        var in_order_list = common.arrayList();
        in_order_list.add(inOrderData);
        var bsList = common.getInBsFromInOrder($, in_order_list, null)
        if (bsList.length > 0) {
          var bsNoList = common.arrayList();
          for (var j = 0; j < bsList.length; j++) {
            bsNoList.add(bsList[j].agent_shipment_no)
          }
          throw '订单['+ rows[i].order_no +']，已生成运单'+ bsNoList +'，请先联系承运商删除对应运单'
        }
        //1.3、构造数据
        var map = common.hashMap();
        map.put("head", inOrderData);
        var list = common.arrayList();
        var list1 = common.arrayList();
        list.add(rows[i].id);
        list1.add(rows[i].lot_no);
        map.put("deleteLineIdList", list);
        map.put("deleteLineLotNoList", list1);
        lineDataByOrder.put(rows[i].order_no, map)
      }
    }else {
      lineDataByOrder[rows[i].order_no].deleteLineIdList.add(rows[i].id);
      lineDataByOrder[rows[i].order_no].deleteLineLotNoList.add(rows[i].lot_no);
    }
  }
  //2、分别判断对应订单是否需要触发接口和邮件
  //2.1、触发接口
  for (var key in lineDataByOrder) {
    var head = lineDataByOrder.get(key).head;
    var deleteLineIdList = lineDataByOrder.get(key).deleteLineIdList;
    if (!common.isNullOrEmpty(deleteLineIdList) && deleteLineIdList.length > 0) {
      $.queryService.createUpdate("in_order_line").in("id", deleteLineIdList).set("is_delete", "1").set("is_delete_remark", remark).update();
    }

    if (head.agent_sys_status == "Synchronized" || head.agent_sys_status == "SyncFailed") {
      try {
        var resultMap = common.in_order_release_common($, head, response);
        if (resultMap.sucess) {
          lineDataByOrder.get(key).put("sysFlag", "Y")
        }else {
          lineDataByOrder.get(key).put("sysFlag", "N")
        }
      } catch (e) {
        lineDataByOrder.get(key).put("sysFlag", "N")
      }
    }else if(head.agent_sys_status == "NoNeedSync"){
      lineDataByOrder.get(key).put("sysFlag", "Y")
    }
  }
  //2.2、触发邮件及更新信息或删除明细
  for (var key in lineDataByOrder) {
    var head = lineDataByOrder.get(key).head;
    var sysFlag = lineDataByOrder.get(key).sysFlag;
    var deleteLineIdList = lineDataByOrder.get(key).deleteLineIdList;
    var deleteLineLotNoList = lineDataByOrder.get(key).deleteLineLotNoList;

    if (sysFlag == 'Y') {
      //2.2.1、接口成功，则发送邮件、删除数据
      var emailFlag = '0';

      var emailD = userMap.get(head.owner);//获取邮箱
      if(head.lane_type=="Outbound" && head.business_type=="Sales"){
        //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
        // if(common.isNullOrEmpty(emailD) && head.lane_type=="Outbound"){
        //   throw "Owner对应邮箱不存在!";
        // }
        emailFlag =  common.eu_order_send_email($, head, emailD, workMap, 'N', null, null, null, null, null);//调用发送邮件公共方法
      }else if(head.lane_type=="direct" && head.business_type=="Sales"){
        //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
        //渠道为分销、直销--hss 20250401
        if( head.channel=="DISTRIBUTION" || head.channel=="UTILITY"){
          emailFlag = common.eu_order_send_email($, head, emailD, workMap, 'N', null, null, null, null, null);
        }
      }
      $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", head.id).update();
      //删除明细数据
      if (deleteLineIdList.length > 0) {
        $.queryService.delete("in_order_line").in("id", deleteLineIdList).execute();
      }
      successList.addAll(deleteLineLotNoList);
    }else if (sysFlag == 'S') {
      //未同步的订单，直接删除明细行
      if (deleteLineIdList.length > 0) {
        $.queryService.delete("in_order_line").in("id", deleteLineIdList).execute();
      }
      successList1.addAll(deleteLineLotNoList);
    }else {
      //2.2.2、接口失败，则回调明细数据
      if (!common.isNullOrEmpty(deleteLineIdList) && deleteLineIdList.length > 0) {
        $.queryService.createUpdate("in_order_line").in("id", deleteLineIdList).set("is_delete", null).set("is_delete_remark", null).update();
      }
      failList.addAll(deleteLineLotNoList);
    }
  }

  //更新订单头信息

  for (var key in lineDataByOrder) {
    var head = lineDataByOrder.get(key).head;
    var sumSql = "select sum(qty) as qty,sum(line_mw) as line_mw, sum(weight) as weight, sum(volumn) as volumn from tri_in_order_line where order_id = "+head.id+" group by order_id";
    logmsg("============sumSql============" + sumSql);
    var sumList = $.queryService.jdbcTemplate.queryForList(sumSql);
    logmsg("============sumList============" + sumList);
    if (sumList.length > 0) {
      $.queryService.createUpdate("in_order").eq("id",head.id).set("total_qty",sumList[0].qty).set("total_weight",sumList[0].weight).set("total_volumn",sumList[0].volumn).set("total_mw",sumList[0].line_mw).update();
    }else {
      $.queryService.createUpdate("in_order").eq("id",head.id).set("total_qty",0).set("total_weight",0).set("total_volumn",0).set("total_mw",0).update();
    }
  }
  //3、增加删除记录表
  //4、返回信息
  response.code = "none";
  if (failList.length > 0) {
    response.code = "error";
  }
  var message = '操作成功'
  if (successList.length > 0) {
    message = message + '；成功删除明细柜号' + successList + '并重新发送邮件'
  }
  if (successList1.length > 0) {
    message = message + '；成功删除明细柜号' + successList1 + '，无需发送邮件'
  }
  if (failList.length > 0) {
    message = message + '；其中删除失败的明细柜号为' + failList
  }
  response.message = message;
}

common.getInBsFromInOrder = function ($, in_order_list, in_order_line_list) {
  var bsList = common.arrayList();
  if (!common.isNullOrEmpty(in_order_list) && in_order_list.length > 0) {
    var orderNoList = common.arrayList();
    for (var i = 0; i < in_order_list.length; i++) {
      orderNoList.add(in_order_list[i].order_no)
    }
    if (orderNoList.length > 0) {
      var selectSql = "select * from tri_in_shipment bs where bs.id in (select bsl.shipment_id from tri_in_shipment_line bsl where bsl.order_no in "+orderNoList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+")";
      logmsg("selectSql========1===============" + selectSql);
      bsList = $.queryService.jdbcTemplate.queryForList(selectSql);
    }
  }else if (!common.isNullOrEmpty(in_order_line_list) && in_order_line_list.length > 0) {
    var orderNoLineList = common.arrayList();
    for (var i = 0; i < in_order_line_list.length; i++) {
      orderNoLineList.add(in_order_line_list[i].order_line_no)
    }
    if (orderNoLineList.length > 0) {
      var selectSql = "select * from tri_in_shipment bs where bs.id in (select bsl.shipment_id from tri_in_shipment_line bsl where bsl.order_line_no in "+orderNoLineList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+")";
      logmsg("selectSql========2===============" + selectSql);
      bsList = $.queryService.jdbcTemplate.queryForList(selectSql);
    }
  }

  return bsList;
}

actions.deleteInOrderLineWithNoInterface = function ($, namespace, request, response) {
  var otmHost = common.get_preference($, "Phase5Host", "");
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var remark = aux.remark;

  if (rows.length <= 0) {
    throw '请勾选至少一条明细进行操作'
  }

  //1、将勾选的订单行进行分组并校验
  var lineDataByOrder = common.hashMap();
  var deleteLineIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    deleteLineIdList.add(rows[i].id)
    if (!lineDataByOrder[rows[i].order_no]) {
      //1.1、查询订单信息
      var inOrderData = $.queryService.select("in_order").eq("order_no", rows[i].order_no).find();
      if (common.isNullOrEmpty(inOrderData)) {
        throw '查询不到订单['+ rows[i].order_no +']，请刷新后重试或联系管理员处理'
      }else {
        if ((inOrderData.lane_type == "Outbound" || inOrderData.lane_type == "direct") && inOrderData.channel == "DISTRIBUTION") {
          //1.2、根据订单查询运单信息
          var in_order_list = common.arrayList();
          in_order_list.add(inOrderData);
          var bsList = common.getInBsFromInOrder($, in_order_list, null)
          if (bsList.length > 0) {
            var bsNoList = common.arrayList();
            for (var j = 0; j < bsList.length; j++) {
              bsNoList.add(bsList[j].agent_shipment_no)
            }
            throw '订单['+ rows[i].order_no +']，已生成运单'+ bsNoList +'，请先联系承运商删除对应运单'
          }
          //1.3、构造数据
          var map = common.hashMap();
          map.put("head", inOrderData);
          var list = common.arrayList();
          var list2 = common.arrayList();
          if (rows[i].is_delete != '2') {
            //非新增的订单行，才记录
            rows[i].is_delete = '1';
            rows[i].is_delete_remark = remark;
            list.add(rows[i]);
            map.put("deleteLineInsertList", list);
          }
          list2.add(rows[i]);
          map.put("deleteLineList", list2);
          lineDataByOrder.put(rows[i].order_no, map)
        }else {
          throw '不可操作非分销业务的订单柜明细'
        }
      }
    }else {
      if (rows[i].is_delete != '2') {
        //非新增的订单行，才记录
        rows[i].is_delete = '1';
        rows[i].is_delete_remark = remark;
        lineDataByOrder[rows[i].order_no].deleteLineInsertList.add(rows[i]);
      }
      lineDataByOrder[rows[i].order_no].deleteLineList.add(rows[i]);
    }
  }
  //2、存入删除记录表并删除对应明细、更新订单头信息
  for (var key in lineDataByOrder) {
    var head = lineDataByOrder.get(key).head;
    var deleteLineInsertList = lineDataByOrder.get(key).deleteLineInsertList;
    var deleteLineList = lineDataByOrder.get(key).deleteLineList;
    //2.1、插入中间表并删除数据
    if (!common.isNullOrEmpty(deleteLineInsertList) && deleteLineInsertList.length > 0) {
      if (head.agent_sys_status == "Synchronized" || head.agent_sys_status == "SyncFailed" || head.agent_sys_status == "NoNeedSync") {
        $.queryService.batchInsert("in_order_line_delete", deleteLineInsertList);
      }
    }

    var deleteLineIdList = common.arrayList();
    if (!common.isNullOrEmpty(deleteLineList) && deleteLineList.length > 0) {
      for (var i = 0; i < deleteLineList.length; i++) {
        deleteLineIdList.add(deleteLineList[i].id);
      }
      if (deleteLineIdList.length > 0) {
        $.queryService.delete("in_order_line").in("id", deleteLineIdList).execute();
      }
    }
    var sumSql = "select sum(qty) as qty,sum(line_mw) as line_mw, sum(weight) as weight, sum(volumn) as volumn from tri_in_order_line where order_id = "+head.id+" group by order_id";
    logmsg("============sumSql============" + sumSql);
    var sumList = $.queryService.jdbcTemplate.queryForList(sumSql);
    logmsg("============sumList============" + sumList);
    if (sumList.length > 0) {
      $.queryService.createUpdate("in_order").eq("id",head.id).set("total_qty",sumList[0].qty).set("total_weight",sumList[0].weight).set("total_volumn",sumList[0].volumn).set("total_mw",sumList[0].line_mw).update();
    }else {
      $.queryService.createUpdate("in_order").eq("id",head.id).set("total_qty",0).set("total_weight",0).set("total_volumn",0).set("total_mw",0).update();
    }
  }
  //3、增加删除记录表
  //4、返回信息
  response.code = "none";
  response.message = common.messageTransport($, "common.message.success", "操作完成");
}


// 推送订单给GD-ITS
common.order_push_gdits = function ($, row, response) {
  logmsg("========order_push_gdits========start========")
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    // 查找提单附件
    var blArr = $.jdbcTemplate.queryForList("select * from tri_in_bl_attachment where bl_no in (select bl_no from tri_in_order_line b1 where b1.order_no='" + row.order_no + "')"); // 查询数据
    row.blArr = blArr;
    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_gdits").find(); // 查询数据
    var body_json = common.order_data_toJson_es_http($, row)

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("x-api-key", 'ubQN8wO-W["l8dFo4UXnI*B0').bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    logmsg("========release=====httpRespone=============" + httpRespone)
    logmsg("========release=====httpRequestResult=============" + httpRequestResult)

    var jsonObj = JSON.parse(httpRequestResult);
    logmsg("========release=====common.toJson(jsonObj)=============" + common.toJson(jsonObj))
    // flag = false;
    // if (common.isNullOrEmpty(httpRequestResult)) {
    //   flag = true;
    // }
    // logmsg("========release=====flag=============" + flag)
    var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "Synchronized").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送成功").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        // $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：【none】").eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送失败，供应商系统给出的提示：{0}", ["【none】"]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_gdits", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_gdits","欧洲订单发放-GDITS",body_json,jsonObj,"GDITS")
  logmsg("========order_push_gdits========end========")
}

// 推送撤销订单给GDITS
common.order_push_gdits_cancel = function ($, row, response) {
  logmsg("========releaseCancel=====order_push_gdits_cancel=====start========")
    row.isDelete = "1";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;

    var adapt_url = $.queryService.select("adapter_protocol_query").eq("code", "order_release_gdits").find(); // 查询数据
    var body_json = common.order_data_toJson_es_http($, row)

    var httpRespone = HTTPREQUEST.post(adapt_url.url).header("Content-Type", "application/json").header("x-api-key", 'ubQN8wO-W["l8dFo4UXnI*B0').bodyText(body_json, "application/json").timeout(900000).send();
    var httpRequestResult = httpRespone.bodyText();
    logmsg("========releaseCancel=====httpRespone=============" + httpRespone)
    logmsg("========releaseCancel=====httpRequestResult=============" + httpRequestResult)
    var jsonObj = JSON.parse(httpRequestResult);
    logmsg("========release=====common.toJson(jsonObj)=============" + common.toJson(jsonObj))
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    // flag = false;
    // if (common.isNullOrEmpty(httpRequestResult)) {
    //   flag = true;
    // }
    // logmsg("========release=====flag=============" + flag)
    if (jsonObj.code == "200") {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_success", "推送撤销发运成功")).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_fail", "推送撤销发运失败，承运商系统返回信息：") + jsonObj.message.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送撤销发运失败，承运商系统返回信息：{0}", [jsonObj.message]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_gdits", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_gdits","欧洲订单发放-GDITS",body_json,jsonObj,"GDITS")
}

// 推送订单给odin
common.order_push_odin = function ($, row, response) {
    logmsg("========order_push_odin========start========")
    row.isDelete = "0";
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    // 查找提单附件
    var blArr = $.jdbcTemplate.queryForList("select * from tri_in_bl_attachment where bl_no in (select bl_no from tri_in_order_line b1 where b1.order_no='" + row.order_no + "')"); // 查询数据
    row.blArr = blArr;
    var httpRequestResult;
    var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;

    try {
        httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release_odin_outbound", row);
    } catch (e) {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_date", $.now()).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败：" + e.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.push_interface_fail", "接口推送失败");
        return;
    }

    var flag = false;
    var errorMsg = 'none'
    logmsg("========release=====httpRequestResult=============" + httpRequestResult)
    if (!common.isNullOrEmpty(httpRequestResult)) {
        var jsonObj = JSON.parse(httpRequestResult);
        logmsg("========release=====jsonObj=============" + jsonObj)
        if (jsonObj.code == '200') {
            flag = true;
        }else {
            errorMsg = jsonObj.message;
        }
    }
    logmsg("========release=====flag=============" + flag)
    // throw 111
    var status = (row.status == "New" || row.status == "Noticed" || row.status == "Cancel" || row.status == "NoticedLog") ? "Released" : row.status;
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    if (flag) {
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "Synchronized").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送成功").set("agent_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        // $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：" + jsonObj.message.substring(0, 950)).eq("id", row.id).update();//更新订单信息
        $.queryService.createUpdate("in_order").set("status", status).set("agent_sys_status", "SyncFailed").set("agent_sys", row.agent_name).set("agent_sys_msg", "推送失败，承运商系统返回信息：【"+ errorMsg +"】").eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送失败，供应商系统给出的提示：{0}", [errorMsg]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_odin", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_odin","欧洲订单发放-Odin",body_json,httpRequestResult,"ODIN")
    logmsg("========order_push_odin========end========")
}

// 推送撤销订单给odin
common.order_push_odin_cancel = function ($, row, response) {
    logmsg("========releaseCancel=====order_push_odin_cancel=====start========")
    row.isDelete = "1";//删除标志为1-删除
    var lines = $.queryService.select("in_order_line").eq("order_id", row.id).findAll(); // 查询数据
    row.lines = lines;
    var attachments = $.queryService.select("in_order_attachment").eq("order_id", row.id).findAll(); // 查询数据
    row.attachments = attachments;
    var httpRequestResult = $.applicationContext.getBean("AdapterProtocolService").output(null, "order_release_odin_outbound", row);
    // 更新货代同步标志为未同步
    var log_type = "OUTPUT", log_status, log_error_type, error_data;
    var flag = false;
    var errorMsg = 'none'
    if (!common.isNullOrEmpty(httpRequestResult)) {
        var jsonObj = JSON.parse(httpRequestResult);
        if (jsonObj.code == '200') {
            flag = true;
        }else {
            errorMsg = jsonObj.message;
        }
    }
    // logmsg("========release=====flag=============" + flag)
    // logmsg("========release=====errorMsg=============" + errorMsg)
    if (flag) {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_success", "推送撤销发运成功")).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransport($, "common.message.success", "操作完成");
        log_status = "SUCCESS";
    } else {
        $.queryService.createUpdate("in_order").set("status", "Cancel").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", common.messageTransport($, "message.in_order_cancel.push_order_cancel_fail", "推送撤销发运失败，承运商系统返回信息：") + errorMsg.substring(0, 950)).set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        response.code = "refresh";
        response.message = common.messageTransportArgs($, "message.order_push.push_failed", "推送撤销发运失败，承运商系统返回信息：{0}", [errorMsg]);
        log_status = "ERROR";
        log_error_type = "BILL_ERROR_TYPE";
        error_data = httpRequestResult;

    }
    common.insert_interface_log($, "order_release_odin", log_type, log_status, log_error_type, body_json, httpRequestResult, error_data, row.order_no);
    common.insertInterfaceLogCommon($,"tm_interface_log","order_release_odin","欧洲订单发放-Odin",body_json,httpRequestResult,"ODIN")
}