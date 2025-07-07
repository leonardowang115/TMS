function logmsg(msg) {
    common.getLogger("**********otdapi.js**********").info(msg);
}
/**
 * 国内otd达成率
 *
 */
actions.OtdInlandBsData = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    //var  rows=common.fromJson(jsonData)
    var rows = JSON.parse(jsonData);
    var otd_inland_bs_data_list2=common.arrayList()
    logmsg("-----------rows---------"+ common.toJson(rows))
    var otd_inland_bs_data_count=0
    logmsg("----expectArrivalTimeBegin---------"+ common.toJson(rows.expectArrivalTimeBegin))
    if (!rows.expectArrivalTimeBegin || rows.expectArrivalTimeBegin === '') {
    //if(common.toJson(rows.expectArrivalTimeBegin)!='Undefined' || common.toJson(rows.expectArrivalTimeBegin)!='' || common.toJson(rows.expectArrivalTimeEnd)!= null ){
        logmsg("------1-------"+ common.toJson(rows.insertTimeBegin))
        logmsg("-------2------"+ common.toJson(rows.insertTimeEnd))
        var otd_inland_bs_data_list=$.queryService.select("cmbu_inland_otd_query").ge("insert_date", common.parseDateTime(rows.insertTimeBegin, "yyyy-MM-dd HH:mm:ss")).le("insert_date", common.parseDateTime(rows.insertTimeEnd, "yyyy-MM-dd HH:mm:ss")).find(rows.pageNo-1,rows.pageSize);
        otd_inland_bs_data_count=$.queryService.select("cmbu_inland_otd_query").ge("insert_date", common.parseDateTime(rows.insertTimeBegin, "yyyy-MM-dd HH:mm:ss")).le("insert_date", common.parseDateTime(rows.insertTimeEnd, "yyyy-MM-dd HH:mm:ss")).count();
    }else{
        var otd_inland_bs_data_list=$.queryService.select("cmbu_inland_otd_query").ge("local_eta", common.parseDateTime(rows.expectArrivalTimeBegin, "yyyy-MM-dd HH:mm:ss")).le("local_eta", common.parseDateTime(rows.expectArrivalTimeEnd, "yyyy-MM-dd HH:mm:ss")).find(rows.pageNo-1,rows.pageSize);
        otd_inland_bs_data_count=$.queryService.select("cmbu_inland_otd_query").ge("local_eta",common.parseDateTime(rows.expectArrivalTimeBegin, "yyyy-MM-dd HH:mm:ss")).le("local_eta", common.parseDateTime(rows.expectArrivalTimeEnd, "yyyy-MM-dd HH:mm:ss")).count();

        logmsg("-----------otd_inland_bs_data_list---------"+ common.toJson(otd_inland_bs_data_list))

    }

    otd_inland_bs_data_list.forEach(function(item){
        var map = common.hashMap();

        map.put("shipmentNo", item.shipment_no);
        map.put("blNo", item.bl_no);
        map.put("customerName", item.customer_name);
        map.put("destNocationName", item.dest_nocation_name);
        map.put("truckNo", item.truck_no);
        map.put("equipment", item.equipment);
        map.put("insertDate", item.insert_date);
        map.put("earlyPickupDate", item.early_pickup_date);
        map.put("leaveTime", item.leave_time);
        map.put("localEta", item.local_eta);
        map.put("localAta", item.local_ata);
        map.put("signTime", item.sign_time);
        map.put("orderType", item.order_type);
        map.put("channel", item.channel);
        map.put("salesArea", item.sales_area);
        map.put("areaSubNo", item.area_sub_no);
        map.put("carrier", item.carrier);
        map.put("insertUserXid", item.insert_user_xid);
        map.put("insertUserName", item.insert_user_name);
        map.put("planDay", item.plan_day);
        map.put("actualDay", item.actual_day);
        map.put("isOnTime", item.is_on_time);
        map.put("days", item.days);
        map.put("oneLevelAbnormals", item.one_level_abnormals);
        map.put("abnormalReasons", item.abnormal_reasons);
        map.put("rateItems", item.rate_items);
        otd_inland_bs_data_list2.add(map)
    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",otd_inland_bs_data_list2)
    result_map.put("total",otd_inland_bs_data_count)
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.insertInterfaceLogCommon ($,"tm_interface_log","OtdInlandBsData","国际OTD达成率",jsonData,response,"数字化风控")

}


/**
 * 国际otd达成率
 *
 */
actions.OtdOverseaBsData = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    //var  rows=common.fromJson(jsonData)
    var rows = JSON.parse(jsonData);
    var otd_oversea_bs_data_list2=common.arrayList()

    logmsg("-----------rows---------"+ common.toJson(rows))
    logmsg("------expectDepartureTimeBegin-------"+ common.toJson(rows.expectDepartureTimeBegin))
    if (!rows.expectDepartureTimeBegin || rows.expectDepartureTimeBegin === '') {
    //if(common.toJson(rows.expectDepartureTimeBegin)=='Undefined' || common.toJson(rows.expectDepartureTimeBegin)=='' || common.toJson(rows.expectDepartureTimeBegin)== null){
        logmsg("-------1------"+ common.toJson(rows.insertTimeBegin))
        logmsg("-------2------"+ common.toJson(rows.insertTimeEnd))
        var otd_oversea_bs_data_list=$.queryService.select("otd_oversea_bs_data").ge("inserttime", rows.insertTimeBegin +" 00:00:00").le("inserttime", rows.insertTimeEnd + " 24:00:00").find(rows.pageNo-1,rows.pageSize);
        var otd_oversea_bs_data_list3=$.queryService.select("otd_oversea_bs_data").ge("inserttime", rows.insertTimeBegin +" 00:00:00").le("inserttime", rows.insertTimeEnd + " 24:00:00").findAll();
    }else{
        var otd_oversea_bs_data_list=$.queryService.select("otd_oversea_bs_data").ge("expectdeparturetime", rows.expectDepartureTimeBegin + " 00:00:00").le("expectdeparturetime", rows.expectDepartureTimeEnd + " 24:00:00").find(rows.pageNo-1,rows.pageSize);
        logmsg("-----------otd_inland_bs_data_list---------"+ common.toJson(otd_oversea_bs_data_list))
        var otd_oversea_bs_data_list3=$.queryService.select("otd_oversea_bs_data").ge("expectdeparturetime", rows.expectDepartureTimeBegin + " 00:00:00").le("expectdeparturetime", rows.expectDepartureTimeEnd + " 24:00:00").findAll();

    }

    otd_oversea_bs_data_list.forEach(function(otd_oversea_bs_data_list){
        var map = common.hashMap();
        map.put("shipmentXid", otd_oversea_bs_data_list.shipmentxid);
        map.put("expectDepartureTime", otd_oversea_bs_data_list.expectdeparturetime);
        map.put("expectArrivalPortTime", otd_oversea_bs_data_list.expectarrivalporttime);
        map.put("actualInPortTime", otd_oversea_bs_data_list.actualinporttime);
        map.put("actualShipmentTime", otd_oversea_bs_data_list.actualshipmenttime);
        map.put("actualSailTime", otd_oversea_bs_data_list.actualsailtime);
        map.put("actualArrivalPortTime", otd_oversea_bs_data_list.actualarrivalporttime);
        map.put("orderType", otd_oversea_bs_data_list.ordertype);
        map.put("salesType", otd_oversea_bs_data_list.salestype);
        map.put("salesRegion", otd_oversea_bs_data_list.salesregion);
        map.put("insertTime", otd_oversea_bs_data_list.inserttime);
        map.put("carrier", otd_oversea_bs_data_list.carrier);
        map.put("bu", otd_oversea_bs_data_list.bu);
        map.put("eta", otd_oversea_bs_data_list.eta);
        map.put("incoTerm", otd_oversea_bs_data_list.incoterm);
        otd_oversea_bs_data_list2.add(map)

    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",otd_oversea_bs_data_list2)
    result_map.put("total",otd_oversea_bs_data_list3.size())
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.insertInterfaceLogCommon ($,"tm_interface_log","OtdOverseaBsData","国际OTD达成率",jsonData,response,"数字化风控")

}