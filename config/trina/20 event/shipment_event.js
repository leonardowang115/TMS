function logmsg(msg) {
  common.getLogger("**********shipment_event.js**********").info(msg);
}

//更新结算单前事件
eventHandlers.bsUpdateBefore = function ($, event) {
  var data = event.data.data;
  logmsg("===========data============" + data);

  if (!_isNullOrEmpty(data.attribute3)) {
    var list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",data.attribute3).findAll();
    if (list.size() > 0) {
      data.bu = list[0].sou1
    }
  }

  //匹配预算号
  var check_map1 = common.hashMap();
  var check_map2 = common.hashMap();
  var return_map = common.getBudgetId($,data.attribute3,data.attribute4,data.parcel_zone,check_map1,check_map2)
  check_map1 = return_map.check_map1;
  check_map2 = return_map.check_map2;
  data.attribute18 = return_map.budget_id;
}
