function logmsg(msg) {
  common.getLogger("**********in_order_event.js**********").info(msg);
}

// 订单删除事件处理方法
eventHandlers.in_order_delete = function ($, event) {
    var data = event.data.data;
    var line_row = common.hashMap();
    if (data.header != null) {
        line_row = data.header;
    }
    else {
        line_row = data;
    }
    if (line_row.data_source == "TMS") {
        // 删除订单时清空国内运单的欧洲订单号
        $.queryService.createUpdate("tm_trina4_shipment").set("in_order_no", null).set("eu_stock_type", "A").set("eu_order_stock", "A").set("eu_order_process", "NEW").eq("in_order_no", line_row.order_no).update();// 更新数据
    } else if (line_row.data_source == "WMS") {
        $.queryService.createUpdate("eu_rma_order").set("in_order_no", null).set("is_push", "0").eq("release_order", line_row.rma_sn_id).update();// 更新数据
    }

    if (line_row.lane_type == "Inbound") {
      //删除入库订单，检查是否存在入库调拨订单，并删除
      var transferOrder = $.queryService.select("in_order").eq("data_source_no",line_row.order_no).findAll();
      if (transferOrder != null && transferOrder.length > 0) {
        for (var i = 0; i < transferOrder.length; i++) {
          var deleteLineSql = "delete from tri_in_order_line where order_id = "+transferOrder[i].id;
          var deleteHeadSql = "delete from tri_in_order where id = "+transferOrder[i].id;
          logmsg("============deleteLineSql============" + deleteLineSql);
          logmsg("============deleteHeadSql============" + deleteHeadSql);
          $.queryService.jdbcTemplate.update(deleteLineSql);
          $.queryService.jdbcTemplate.update(deleteHeadSql);
        }
      }
    }else if (line_row.lane_type == "transfer") {
      //删除调拨订单，检查是否存在对应的入库订单，是则更新对应明细的调拨生成标识
      var source_order = $.queryService.select("in_order").eq("order_no",line_row.data_source_no).eq("lane_type","Inbound").find();
      if (source_order) {
        var transferLineData = $.queryService.select("in_order_line").eq("order_id",line_row.id).findAll();
        logmsg("============transferLineData============" + transferLineData);
        var sourceLineNo = common.arrayList();
        for (var i = 0; i < transferLineData.length; i++) {
          logmsg("============transferLineData[i].data_source_line_no============" + transferLineData[i].data_source_line_no);
          sourceLineNo.add(transferLineData[i].data_source_line_no);
        }
        if (sourceLineNo.length > 0) {
          $.queryService.createUpdate("in_order_line").in("order_line_no",sourceLineNo).set("is_inbound_transfer","0").update();
        }
      }
    }
}

//订单明细删除事件处理方法
eventHandlers.in_order_line_delete = function ($, event) {
  var data = event.data.data;
  logmsg("======in_order_line_delete======data============" + data);
  logmsg("======in_order_line_delete======data.id============" + data.id);
  var line_row = common.hashMap();
  if (data != null) {
      line_row = data;
  }
  if (line_row.is_inbound_transfer == "1") {
    //有对应入库调拨订单明细，则删除对应调拨订单明细
    var transferLineData = $.queryService.select("in_order_line").eq("data_source_line_no",line_row.order_line_no).findAll();
    if (transferLineData != null && transferLineData.length > 0) {
      var transferOrderIdList = new java.util.HashSet()
      for (var i = 0; i < transferLineData.length; i++) {
        transferOrderIdList.add(transferLineData[i].order_id);
        var deleteLineSql = "delete from tri_in_order_line where id = "+transferLineData[i].id;
        logmsg("============deleteLineSql============" + deleteLineSql);
        $.queryService.jdbcTemplate.update(deleteLineSql);
      }
      //检查调拨订单的情况，重新汇总头数据或直接删除调拨订单
      transferOrderIdList.forEach(function(setr){
        var checkSql = "select count(1) as countt from tri_in_order_line where order_id = "+setr;
        logmsg("============checkSql============" + checkSql);
        var checkList = $.queryService.jdbcTemplate.queryForList(checkSql);
        if (checkList[0].countt <= 0) {
          //删除入库调拨订单
          var deleteHeadSql = "delete from tri_in_order where id = "+setr;
          logmsg("============deleteHeadSql============" + deleteHeadSql);
          $.queryService.jdbcTemplate.update(deleteHeadSql);
        }else {
          //汇总头数据
          var sumSql = "select sum(qty) as qty,sum(line_mw) as line_mw, sum(weight) as weight, sum(volumn) as volumn from tri_in_order_line where id = "+setr+" group by order_id";
          logmsg("============sumSql============" + sumSql);
          var sumList = $.queryService.jdbcTemplate.queryForList(sumSql);
          $.queryService.createUpdate("in_order").eq("id",setr).set("total_qty",sumList[0].qty).set("total_weight",sumList[0].weight).set("total_volumn",sumList[0].volumn).set("total_mw",sumList[0].line_mw).update();
        }
      })
    }
  }else {
    //检查明细是否存储了入库订单行号，是则回调对应入库订单行的调拨状态
    logmsg("============line_row.data_source_line_no============" + line_row.data_source_line_no);
    if (!common.isNullOrEmpty(line_row.data_source_line_no)) {
      $.queryService.createUpdate("in_order_line").eq("order_line_no",line_row.data_source_line_no).set("is_inbound_transfer","0").update();
    }
  }
}
