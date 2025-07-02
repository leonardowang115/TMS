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
    logmsg("----expectArrivalTimeBegin---------"+ common.toJson(rows.expectArrivalTimeBegin))
    if (!rows.expectArrivalTimeBegin || rows.expectArrivalTimeBegin === '') {
    //if(common.toJson(rows.expectArrivalTimeBegin)!='Undefined' || common.toJson(rows.expectArrivalTimeBegin)!='' || common.toJson(rows.expectArrivalTimeEnd)!= null ){
        logmsg("------1-------"+ common.toJson(rows.insertTimeBegin))
        logmsg("-------2------"+ common.toJson(rows.insertTimeEnd))
        var otd_inland_bs_data_list=$.queryService.select("cmbu_inland_otd_query").ge("insert_date", common.parseDateTime(rows.insertTimeBegin, "yyyy-MM-dd HH:mm:ss")).le("insert_date", common.parseDateTime(rows.insertTimeEnd, "yyyy-MM-dd HH:mm:ss")).find(rows.pageNo-1,rows.pageSize);
        var otd_inland_bs_data_list3=$.queryService.select("cmbu_inland_otd_query").ge("insert_date", common.parseDateTime(rows.insertTimeBegin, "yyyy-MM-dd HH:mm:ss")).le("insert_date", common.parseDateTime(rows.insertTimeEnd, "yyyy-MM-dd HH:mm:ss")).findAll();
    }else{
        var otd_inland_bs_data_list=$.queryService.select("cmbu_inland_otd_query").ge("local_eta", common.parseDateTime(rows.expectArrivalTimeBegin, "yyyy-MM-dd HH:mm:ss")).le("local_eta", common.parseDateTime(rows.expectArrivalTimeEnd, "yyyy-MM-dd HH:mm:ss")).find(rows.pageNo-1,rows.pageSize);
        var otd_inland_bs_data_list3=$.queryService.select("cmbu_inland_otd_query").ge("local_eta",common.parseDateTime(rows.expectArrivalTimeBegin, "yyyy-MM-dd HH:mm:ss")).le("local_eta", common.parseDateTime(rows.expectArrivalTimeEnd, "yyyy-MM-dd HH:mm:ss")).findAll();

        logmsg("-----------otd_inland_bs_data_list---------"+ common.toJson(otd_inland_bs_data_list))

    }

    otd_inland_bs_data_list.forEach(function(otd_inland_bs_data_list){
        var map = common.hashMap();

        map.put("shipmentNo", otd_inland_bs_data_list.shipment_no);
        map.put("blNo", otd_inland_bs_data_list.bl_no);
        map.put("customerName", otd_inland_bs_data_list.customer_name);
        map.put("destNocationName", otd_inland_bs_data_list.dest_nocation_name);
        map.put("truckNo", otd_inland_bs_data_list.truck_no);
        map.put("equipment", otd_inland_bs_data_list.equipment);
        map.put("insertDate", otd_inland_bs_data_list.insert_date);
        map.put("earlyPickupDate", otd_inland_bs_data_list.early_pickup_date);
        map.put("leaveTime", otd_inland_bs_data_list.leave_time);
        map.put("localEta", otd_inland_bs_data_list.local_eta);
        map.put("localAta", otd_inland_bs_data_list.local_ata);
        map.put("signTime", otd_inland_bs_data_list.sign_time);
        map.put("orderType", otd_inland_bs_data_list.order_type);
        map.put("channel", otd_inland_bs_data_list.channel);
        map.put("salesArea", otd_inland_bs_data_list.sales_area);
        map.put("areaSubNo", otd_inland_bs_data_list.area_sub_no);
        map.put("carrier", otd_inland_bs_data_list.carrier);
        map.put("insertUserXid", otd_inland_bs_data_list.insert_user_xid);
        map.put("insertUserName", otd_inland_bs_data_list.insert_user_name);
        map.put("planDay", otd_inland_bs_data_list.plan_day);
        map.put("actualDay", otd_inland_bs_data_list.actual_day);
        map.put("isOnTime", otd_inland_bs_data_list.is_on_time);
        map.put("days", otd_inland_bs_data_list.days);
        map.put("oneLevelAbnormals", otd_inland_bs_data_list.one_level_abnormals);
        map.put("abnormalReasons", otd_inland_bs_data_list.abnormal_reasons);
        map.put("rateItems", otd_inland_bs_data_list.rate_items);
        otd_inland_bs_data_list2.add(map)
    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",otd_inland_bs_data_list2)
    result_map.put("total",otd_inland_bs_data_list3.size())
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