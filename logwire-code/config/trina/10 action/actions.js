function logmsg(msg) {
  common.getLogger("****************actions.js****************").info(msg);
}

actions.inlandReceiptRegistration = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  var shipment_gid_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    shipment_gid_list.add(rows[i].shipment_gid);
  }
  $.queryService.createUpdate("shipment").in("shipment_gid",shipment_gid_list).set("is_back",aux.is_back).set("receipt_no",aux.receipt_no).update();

  response.code = "none";
	response.message = "登记成功";
}
//打开异常费用明细
actions.view_abnormal_fees = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var datas = common.arrayList();
  var row=rows[0]
  // datas=$.queryService.select("shipment_costException").eq("shipment_gid",row.shipment_gid).eq("cost_type","A").eq("is_weighted","N").eq("is_abnormal_fee","1").findAll()
  datas=$.queryService.select("shipment_costException").eq("shipment_gid",row.shipment_gid).eq("basemodel__des","异常费用").eq("is_weighted","N").findAll()

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'abnormal_fees_Data',
    'value': {
      rows: datas
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'abnormal_fees_Data.showDialog',
    'rawEventData': 'data'
  }))
}

//打开异步导出页面
actions.asyn_export_open = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var datas = common.arrayList();
  datas=$.queryService.select("notification").findAll()
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'asyc_export_data',
    'value': {
      rows: datas
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'asyc_export_data.showDialog',
    'rawEventData': 'data'
  }))
}