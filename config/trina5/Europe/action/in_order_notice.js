function logmsg(msg) {
    common.getLogger("in_order_notice.js").info(msg);
}
// 欧洲港口直发订单通知方法集合

var HTTPREQUEST = Java.type("jodd.http.HttpRequest");
var ResponseData = Java.type("logwire.web.service.ResponseData");// 引用java的ResponseData类，创建响应【ResponseData】实例使用

// 订单查询订单发放按钮点击方法。1.调用欧洲订单发放公共方法；2.出库订单会判断生成调拨订单并发放。
actions.in_order_notice = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
      if (row.lane_type != "direct") {
        throw common.messageTransportArgs($, "message.order_notice.order_no_need_to_notice", "非港口直发的订单[xxx]，无需通知货代", [row.order_no]);
      }
      if (row.status != "New" && row.status != 'Noticed') {
        throw common.messageTransportArgs($, "message.order_notice.order_can_not_notice", "已发放的订单[xxx]，无需通知货代", [row.order_no]);
      }
      var resultMap = common.in_order_notice_common($, row, response);
      if (!resultMap.sucess) {
          throw resultMap.message;
      }
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 欧洲港口直发订单通知公共方法。1.已经配置了接口的将通过接口推送；2.所有发放的订单都会发送邮件
common.in_order_notice_common = function ($, row, response) {
    if (!response) {
        response = new ResponseData();
    }
    if ((row.agent_name || "") == "") {
        throw common.messageTransport($, "message.in_order_release.agent_check", "未填写承运商，不能发放。")
    }
    var resultMap = common.hashMap();
    resultMap.sucess = true;
    resultMap.message = "";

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
    } else {//TMS内发放
        $.queryService.createUpdate("in_order").set("agent_sys_status", "NoNeedSync").eq("id", row.id).update();//更新订单信息
    }

    var status = row.status == "New" ? "Noticed" : row.status;
    $.queryService.createUpdate("in_order").set("status", status).set("notice_status", "1").set("notice_or_cancel", "1").set("notice_agent_name", row.agent_name).set("notice_sys_date", $.now()).eq("id", row.id).update();//更新订单状态等信息
    //通知邮件？
    // common.send_release_email_to_carrier($, row);
    return resultMap;
}

// 订单撤销发放
actions.in_order_notice_cancel = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    rows.forEach(function (row) {
      if (row.lane_type != "direct") {
        throw common.messageTransportArgs($, "message.order_notice.order_no_need_to_cancel_notice", "非港口直发的订单[xxx]，无需取消通知货代", [row.order_no]);
      }
      if (row.status != "New" && row.status != 'Noticed') {
        throw common.messageTransportArgs($, "message.order_notice.order_can_not_cancel_notice", "已发放的订单[xxx]，无需取消通知货代", [row.order_no]);
      }
      common.order_push_cancel_notice_common($, row, response);
    });
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 订单撤销发放公共方法
common.order_push_cancel_notice_common = function ($, row, response) {
  $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("notice_status", "0").set("notice_or_cancel", "0").set("notice_agent_name", row.agent_name).set("notice_sys_date", $.now()).eq("id", row.id).update();//更新订单信息
    if (row.agent_sys_status == "NoNeedSync" || row.agent_sys_status == "SyncFailed") {// 无需同步、同步失败 时不需要调用接口
        // $.queryService.createUpdate("in_order").set("status", "New").set("agent_sys_status", "New").set("agent_sys", null).set("agent_sys_msg", "").set("agent_sys_date", null).eq("id", row.id).update();//更新订单信息
        //邮件？
        // common.send_cancel_release_email_to_carrier($, row);
    } else if (row.agent_sys_status == "Synchronized") {

        var sys_line_cfg = common.external_interface_send_check($, "order_release", row.agent_name);
        if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release") {//接口发放
            common.order_push_hih_revocation($, row, response);
            //邮件？
            // common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_es") {//接口发放
            common.order_push_es_cancel($, row, response);
            //邮件？
            // common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_vmr") {//接口发放
            common.order_push_vmr_cancel($, row, response);
            // common.send_cancel_release_email_to_carrier($, row);
        } else if (sys_line_cfg && sys_line_cfg.adapter_protocol_code == "order_release_oocl") {//接口发放
            common.order_push_oocl_cancel($, row, response);
            // common.send_cancel_release_email_to_carrier($, row);
        } else {
            // throw common.messageTransportArgs($, "message.order_push.revocation_docking_carrier", "未对接承运商{0}，不能撤销推送。", [row.agent_name]);
        }
    }
    else {
        throw common.messageTransport($, "message.in_order_cancel.agent_sys_status_check", "同步货代系统状态非已同步、同步失败、无需同步，不需要撤销发放。");
    }
}
