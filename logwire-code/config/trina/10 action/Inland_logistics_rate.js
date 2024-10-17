function logmsg(msg){
    common.getLogger("********Inland_logistics_rate.js********").info(msg)
}
//按钮触发内陆物流费率接口
actions.inland_logistics_rate_send = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    common.invoke_inland_logistics_rate($,rows)
    response.message = "同步成功";
}
//将内陆物流费率转成json
common.Inland_logistics_rate_toJson = function ($, datas) {
    logmsg("=======[Inland_logistics_rate_toJson]组装前的参数为=======" + common.toJson(datas))
    var json_list=common.arrayList()
    datas.forEach(function (data) {
        var json = common.hashMap()
        try {
            var item=$.queryService.select("rate_geoQuery").eq("rate_geo_xid",data.rate_geo_xid).findAll()[0]
            logmsg("=====查到的rate为"+common.toJson(item))
            var lines=common.arrayList()
            //先查找费率组
            var group_gids=$.queryService.select("rate_geo_cost_group").eq("rate_geo_gid",item.rate_geo_gid).findAll()
            logmsg("=====查到的费率组为"+common.toJson(group_gids))
            if (group_gids.length){
                //根据费率组查找费用信息
                var costs=$.queryService.select("rate_geo_cost").eq("rate_geo_cost_group_gid",group_gids[0].rate_geo_cost_group_gid).findAll()
                logmsg("=====查到的费用为"+common.toJson(costs))

                if (costs.length){
                    costs.forEach(function (cost) {
                        var cost_map=common.hashMap()
                        cost_map.put("costType",cost.cost_code_gid)
                        cost_map.put("cost",cost.charge_amount)
                        cost_map.put("currency",cost.charge_currency_gid)
                        lines.add(cost_map)
                    })
                }
            }
            logmsg("=====明细为"+common.toJson(lines))

            json.put("rateGeoXid", item.rate_geo_xid);
            json.put("rateOfferingXid", item.rate_offering_gid.replace("TRINA.",""));
            json.put("rateGeoDesc", item.rate_geo_desc);
            json.put("isActive", item.is_active);
            json.put("effectiveDate", item.effective_date==null?null:common.formatDateTime(item.effective_date, 'yyyy-MM-dd HH:mm:ss'));
            json.put("expirationDate", item.expiration_date==null?null:common.formatDateTime(item.expiration_date, 'yyyy-MM-dd HH:mm:ss'));
            json.put("sourceLocation", item.x_lane_gid__source_location_gid==null?null:item.x_lane_gid__source_location_gid.replace("TRINA.",""));
            json.put("sourceCity", item.x_lane_gid__source_city);
            json.put("sourceCountry", item.x_lane_gid__source_country_code3_gid);
            json.put("destLocation", item.x_lane_gid__dest_location_gid==null?null:item.x_lane_gid__dest_location_gid.replace("TRINA.",""));
            json.put("destCity", item.x_lane_gid__dest_city);
            json.put("destCountry", item.x_lane_gid__dest_country_code3_gid);
            json.put("equipment", item.attribute19);
            json.put("type", item.attribute20);
            json.put("insertUser", item.insert_user);
            json.put("insertDate", item.insert_date==null?null:common.formatDateTime(item.insert_date, 'yyyy-MM-dd HH:mm:ss'));
            json.put("lines", lines);
            json_list.add(json)
        } catch (e) {
            logmsg("========报错为"+e)
        }
    })

    logmsg("=======[Inland_logistics_rate_toJson]组装后参数为=======" + common.toJson(json_list))
    return common.toJson(json_list);
}
//内陆物流费结果处理方法
common.Inland_logistics_rate_result = function($, bodyText, result){
    logmsg("=======请求参数为"+common.toJson(bodyText))
    logmsg("=======返回结果为"+common.toJson(result))
    var interfaceLogMap=common.hashMap()
    var jsonResult = JSON.parse(result);
    if (jsonResult.success==true){
        interfaceLogMap.put("interface_status", "10");
    }else{
        interfaceLogMap.put("error_message", jsonResult.data.result.message);
        interfaceLogMap.put("interface_status", "20");
    }
    interfaceLogMap.put("interface_code", "Inland_logistics_rate");
    interfaceLogMap.put("interface_name", "内陆物流费");
    interfaceLogMap.put("request_data", bodyText);
    interfaceLogMap.put("response_data", result);
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "SRM");	//外部系统
    interfaceLogMap.put("interface_way", "发起");	//接口方式
    $.queryService.insert("interface_log", interfaceLogMap);
}

//调用内陆物流费接口的公共方法
common.invoke_inland_logistics_rate = function ($, rows) {
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    //调用内陆物流费率接口
    var result=adapterProtocolService.outputs(null, "Inland_logistics_rate", rows);
    var requestbody=common.Inland_logistics_rate_toJson($,rows)
    var jsonResult = JSON.parse(result);
    var return_result=jsonResult.data.result
    var interfaceLogMap=common.hashMap()
    if (jsonResult.success==true){
        interfaceLogMap.put("interface_status", "10");
    }else{
        var message=''
        return_result.forEach(function (re) {
            if (re.code!='S'){
                message+=(re.billNoOs+":"+re.message+";")
            }
        })
        //调用失败
        interfaceLogMap.put("error_message",message);
        interfaceLogMap.put("interface_status", "20");
    }
    //对成功的运输点打上标识
    var rate_geo_xids=common.arrayList()
    return_result.forEach(function (re) {
        if (re.code=='S'){
            rate_geo_xids.add(re.billNoOs)
        }
    })
    if (rate_geo_xids.length){
        logmsg("=======同步成功的rate_geo为"+common.toJson(rate_geo_xids))
        $.queryService.createUpdate("rate_geo").in("rate_geo_xid",rate_geo_xids).set("attribute4","1").update();
    }
    interfaceLogMap.put("interface_code", "Inland_logistics_rate");
    interfaceLogMap.put("interface_name", "内陆物流费");
    interfaceLogMap.put("request_data", requestbody);
    interfaceLogMap.put("response_data", result);
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "SRM");	//外部系统
    interfaceLogMap.put("interface_way", "发起");	//接口方式
    $.queryService.insert("interface_log", interfaceLogMap);
}
//定时推送内陆物流费到srm
tasks.rate_to_srm_task = function($, taskContext, args) {
    logmsg("============rate_to_srm_task===========")
    var sql="select rate_geo_xid from rate_geo where rownum <=100 and attribute4 is null and attribute20='海外国内陆运标准费率'"
    logmsg("=====执行的sql为"+sql)
    var rows = $.jdbcTemplate.queryForList(sql)
    if (rows.size()>0){
        common.invoke_inland_logistics_rate($,rows)
    }

}