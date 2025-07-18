function logmsg(msg) {
    common.getLogger("booking_carrier_interface.js").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
var Hashing = Java.type("com.google.common.hash.Hashing");
var Charsets = Java.type("com.google.common.base.Charsets");
/*
* 1.接口名称:订舱委托同步
* 2.触发条件:生成订舱委托时触发
* */
common.build_booking_commission_jsonObject = function($,datas,aux){
    logmsg("=======build_booking_commission_jsonObject=======" + datas)
    datas.forEach(function(data){
        var lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",data.id).findAll()
        var box_volume_lines=$.queryService.select("tm_box_volume_line").eq("order_base_id",data.id).findAll()
        if (lines.length>0){
            lines=create_order_base_lines($,lines)
        }else{
            lines=null
        }
        if (box_volume_lines.length>0){
            box_volume_lines=create_box_volume_lines($,box_volume_lines)
        }else{
            box_volume_lines=null
        }
        var c_map = common.hashMap(
            "sync_identifier",common.isNullOrEmpty(data.sync_identifier)?(data.push_carrier=='0'?"I":"D"):data.sync_identifier,  //同步标识
            "order_base_id",data.order_base_no, //基础订单编号
            "sales_area",data.sales_area, //销售区域
            "customer",data.customer, //客户名称
            "pi_number",data.pi_number, //PI No
            "port_of_departure",data.port_of_source_location_name, //起运港
            "destination_port",data.port_of_dest_location_name, //目的港
            "total_number",data.qty, //总数量
            "inco_term_gid",data.inco_term, //贸易条款
            "require_eta",common.isNullOrEmpty(aux.require_eta)?null:common.formatDateTime(aux.require_eta, 'yyyy-MM-dd HH:mm:ss'), //要求 ETA
            "require_etd",common.isNullOrEmpty(aux.require_etd)?null:common.formatDateTime(aux.require_etd, 'yyyy-MM-dd HH:mm:ss'), //要求 ETD
            "destination_port_free_date",aux.destination_port_free_date,//目的港免箱期
            "booking_commission_date",common.isNullOrEmpty(data.booking_commission_date)?common.formatDateTime(common.now(), 'yyyy-MM-dd HH:mm:ss'):common.formatDateTime(data.booking_commission_date, 'yyyy-MM-dd HH:mm:ss'), //委托时间
            "servprov_gid",aux.carrier, //承运商
            "attribute1",data.portofl__port_code,//起运港国际编码
            "attribute2",data.portofd__port_code,//目的港国际编码
            "attribute3",null,
            "attribute4",null,
            "attribute5",null,
            "line1",lines,
            "line2",box_volume_lines
        )
        var carrier=aux.carrier
        var json = common.toJson(c_map)
        logmsg("===========承运商为"+carrier)
        var url=null;
        if (!common.isNullOrEmpty(carrier)){
            var url_list=$.queryService.select("md_serv_url_config").eq("carrier",carrier).eq("url_type","booking_commission").findAll()
            if (url_list.length>0){
                url=url_list[0].esb_url
                var interface_log_map = common.hashMap();
                var result=""
                try {
                    logmsg("==订舱委托调用承运商入参为:"+json)
                    result =common.serv_booking_commission_api($,url,json,url_list[0].authorization,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                    if (result.code=='200'){
                        interface_log_map.put("interface_status","10");	//接口状态-正常
                        $.queryService.createUpdate("tm_order_base").eq("id",data.id)
                            .set("push_carrier", "1").update()
                    }else if(result.code=='401' && result.msg=='账号未登录' && url_list[0].type=='1'){
                        var map=common.hashMap()
                        map.put("accessKey",url_list[0].accesskey)
                        map.put("secretKey",url_list[0].secretkey)
                        var timestamp=new Date(common.now()).getTime()
                        map.put("timestamp",timestamp)
                        var signature=url_list[0].secretkey+url_list[0].accesskey+timestamp
                        signature=Hashing.md5().hashString(signature, Charsets.UTF_8).toString();
                        map.put("signature",signature)
                        logmsg("=====构造的map为"+common.toJson(map))
                        result = common.httpRequest
                            .post(url_list[0].token_url)
                            .bodyText(common.toJson(map), 'application/json', 'UTF-8')
                            .header("Content-Type", "application/json")
                            .timeout(30000) // 调用别人的接口，都需要设置超时任务
                            .send()
                        result.contentType("application/json")
                        result.charset("utf-8")
                        result=JSON.parse(result.bodyText())
                        if (result.code=='0'){
                            var accessToken=result.data.accessToken
                            logmsg("===获取token返回的token为"+accessToken)
                            //更新承运商的authorization
                            $.queryService.createUpdate("md_serv_url_config").eq("carrier", carrier)
                                .set("authorization", "Bearer "+accessToken).update()
                            result=common.serv_booking_commission_api($,url,json,"Bearer "+accessToken,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                            if (result.code=='200'){
                                interface_log_map.put("interface_status","10");	//接口状态-正常
                                $.queryService.createUpdate("tm_order_base").eq("id",data.id)
                                    .set("push_carrier", "1").update()
                            }else{
                                interface_log_map.put("error_message",result.msg);	//异常信息
                                interface_log_map.put("interface_status","20");	//接口状态-异常
                            }
                        }else{
                            interface_log_map.put("error_message","获取token报错:"+result.msg);	//异常信息
                            interface_log_map.put("interface_status","20");	//接口状态-异常
                        }
                    }else if(result.code=='401' && result.msg=='账号未登录' && url_list[0].type=='2'){
                        var map=common.hashMap()
                        map.put("grant_type",url_list[0].grant_type)
                        map.put("username",url_list[0].username)
                        map.put("password",url_list[0].password)
                        var timestamp=new Date(common.now()).getTime()
                        map.put("timestamp",timestamp)
                        var signature=url_list[0].secretkey+url_list[0].accesskey+timestamp
                        signature=Hashing.md5().hashString(signature, Charsets.UTF_8).toString();
                        map.put("signature",signature)
                        logmsg("=====构造的map为"+common.toJson(map))
                        result = common.httpRequest
                            .post(url_list[0].token_url)
                            .bodyText(common.toJson(map), 'application/json', 'UTF-8')
                            .header("Content-Type", "application/json")
                            .timeout(30000) // 调用别人的接口，都需要设置超时任务
                            .send()
                        result.contentType("application/json")
                        result.charset("utf-8")
                        result=JSON.parse(result.bodyText())
                        if (result.code=='0'){
                            var accessToken=result.data.accessToken
                            logmsg("===获取token返回的token为"+accessToken)
                            //更新承运商的authorization
                            $.queryService.createUpdate("md_serv_url_config").eq("carrier", carrier)
                                .set("authorization", "Bearer "+accessToken).update()
                            result=common.serv_booking_commission_api($,url,json,"Bearer "+accessToken,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                            if (result.code=='200'){
                                interface_log_map.put("interface_status","10");	//接口状态-正常
                                $.queryService.createUpdate("tm_order_base").eq("id",data.id)
                                    .set("push_carrier", "1").update()
                            }else{
                                interface_log_map.put("error_message",result.msg);	//异常信息
                                interface_log_map.put("interface_status","20");	//接口状态-异常
                            }
                        }else{
                            interface_log_map.put("error_message","获取token报错:"+result.msg);	//异常信息
                            interface_log_map.put("interface_status","20");	//接口状态-异常
                        }
                    }else{
                        interface_log_map.put("error_message",result.msg);	//异常信息
                        interface_log_map.put("interface_status","20");	//接口状态-异常
                    }
                }catch (e) {
                    interface_log_map.put("error_message",e);	//异常信息
                    interface_log_map.put("interface_status","20");	//接口状态-异常
                }
                interface_log_map.put("interface_code","booking_commission_sync_carrier");	//接口代码
                interface_log_map.put("interface_name","订舱委托同步承运商接口");	//接口描述
                interface_log_map.put("interface_type","HTTP");	//接口类型
                interface_log_map.put("external_system",carrier+"系统");	//外部系统
                interface_log_map.put("interface_way","发起");	//接口方式
                interface_log_map.put("request_data",json);	//请求报文
                interface_log_map.put("response_data",common.toJson(result));	//响应报文
                interface_log_map.put("insert_user","TRINA.EDI");	//接口插入用户
                $.queryService.insert("tm_interface_log",interface_log_map);
            }
        }

    })


}
//组装基础订单明细数据
function create_order_base_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("line_number",line.order_base_line_no)
        map.put("source_location_gid",line.source_location_name)
        map.put("original_location",line.ori_receiving_warehouse)
        map.put("source_province",line.source_location_province)
        map.put("source_city",line.source_location_city)
        map.put("source_destination",line.source_destination)
        map.put("dest_location_gid",line.dest_location_id)
        map.put("dest_location_name",line.dest_location_name)
        map.put("receiving_province",line.dest_location_province)
        map.put("receiving_city",line.dest_location_city)
        map.put("destination",line.dest_location_detail)
        map.put("lot_no",line.lot_no)
        map.put("ctr",line.ctr)
        map.put("type",line.product_code)
        map.put("power",line.power)
        map.put("qty",line.qty)
        map.put("qty_per_pallet",line.qty_per_pallet)
        map.put("pallets",line.pallets)
        map.put("attribute1",line.gpi_no)
        map.put("attribute2",null)
        map.put("attribute3",null)
        map.put("attribute4",null)
        map.put("attribute5",null)
        list.add(map)
    })
    return list
}
//组装基础订单箱型箱量明细数据
function create_box_volume_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("container_mode",line.container_mode)
        map.put("container_quantity",line.container_quantity)
        list.add(map)
    })
    return list
}

//承运商调用订舱委托、运输任务公共接口
common.serv_booking_commission_api=function ($,url,json,authorization,tenant_id,type,tsl_clientid,tsl_clientsecret){
    var myresult=null
    logmsg("=====请求链接为"+url)
    logmsg("=====请求参数为"+json)
    logmsg("=====请求参数授权为"+authorization)
    logmsg("=====请求参数id为"+tenant_id)
    logmsg("=====请求参数类型为"+type)
    logmsg("=====请求参数tsl_clientid为"+tsl_clientid)
    logmsg("=====请求参数tsl_clientsecret为"+tsl_clientsecret)
    if (type && type=='1'){
        myresult=common.httpRequest
            .post(url)
            .bodyText(json, 'application/json', 'UTF-8')
            //.header("Content-Type", "application/json")
            .header("Authorization", authorization)
            .header("tenant-id", tenant_id)
            .header("tsl-clientid", tsl_clientid)
            .header("tsl-clientsecret", tsl_clientsecret)
            .timeout(30000) // 调用别人的接口，都需要设置超时任务
            .send()
    }else if(type && type=='2'){
        myresult=common.httpRequest
            .post(url)
            .bodyText(json, 'application/json', 'UTF-8')
            //.header("Content-Type", "application/json")
            .header("Authorization",authorization)
            .header("tsl-clientid", tsl_clientid)
            .header("tsl-clientsecret", tsl_clientsecret)
            .timeout(30000) // 调用别人的接口，都需要设置超时任务
            .send()

    }else{
        myresult=common.httpRequest
            .post(url)
            .bodyText(json, 'application/json', 'UTF-8')
            //.header("Content-Type", "application/json")
            .header("tsl-clientid", tsl_clientid)
            .header("tsl-clientsecret", tsl_clientsecret)
            .timeout(30000) // 调用别人的接口，都需要设置超时任务
            .send()
    }
    myresult.contentType("application/json")
    myresult.charset("utf-8")
    myresult=JSON.parse(myresult.bodyText())
    return myresult
}
