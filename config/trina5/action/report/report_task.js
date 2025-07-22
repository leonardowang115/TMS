function logmsg(msg) {
    common.getLogger("**********report_task.js**********").info(msg);
}


//每日23点记录国内组件的日提货进度情况
tasks.recordCmbuInlandDayLoadInformation = function($, taskContext, args){
  logmsg("===============recordCmbuInlandDayLoadInformation==============start===========")
  common.runRecordCmbuInlandDayLoadInformation($);
  logmsg("===============recordCmbuInlandDayLoadInformation===============end============")
}

common.runRecordCmbuInlandDayLoadInformation = function($){
  logmsg("===============runRecordCmbuInlandDayLoadInformation==============start===========")
  var dayLoadDataList = $.queryService.select("cmbu_day_load_view_query").findAll();
  if (dayLoadDataList.length > 0) {
    $.queryService.delete("cmbu_day_load").eq("today", dayLoadDataList[0].today).execute()
  }

  var insertList = common.arrayList();
  for (var i = 0; i < dayLoadDataList.length; i++) {
    var insertMap = common.hashMap();
    insertMap.put("today",dayLoadDataList[i].today);
    insertMap.put("bl_no",dayLoadDataList[i].bl_no);
    insertMap.put("customer_name",dayLoadDataList[i].max_customer_name);
    insertMap.put("carrier",dayLoadDataList[i].carrier);
    insertMap.put("source_location_name",dayLoadDataList[i].max_source_location_name);
    insertMap.put("dest_location_name",dayLoadDataList[i].max_dest_location_name);
    insertMap.put("equipment",dayLoadDataList[i].equipment);
    insertMap.put("shipment_name",dayLoadDataList[i].max_shipment_name);
    insertMap.put("bs_count",dayLoadDataList[i].bs_count);
    insertMap.put("bs_power",dayLoadDataList[i].bs_power);
    insertMap.put("bs_no_truck_count",dayLoadDataList[i].bs_no_truck_count);
    insertMap.put("bs_no_truck_power",dayLoadDataList[i].bs_no_truck_power);
    insertMap.put("bs_load_count",dayLoadDataList[i].bs_load_count);
    insertMap.put("bs_load_power",dayLoadDataList[i].bs_load_power);
    insertMap.put("create_user",dayLoadDataList[i].max_insert_user);
    insertList.add(insertMap);
  }
  $.queryService.batchInsert("cmbu_day_load", insertList);
  logmsg("===============runRecordCmbuInlandDayLoadInformation===============end============")
}
