function logmsg(msg) {
    common.getLogger("fobapi.js").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
var Hashing = Java.type("com.google.common.hash.Hashing");
var Charsets = Java.type("com.google.common.base.Charsets");
/*
* 1.接口名称:订舱结果反馈
* 2.触发方式:接口调用触发
* */
httpHandlers.booking_commission_feedback = function ($, httpRequest, httpResponse) {
    logmsg("==========booking_commission_feedback====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    //构造日志map
    var interface_log_map = common.hashMap();

    try {
        // 校验接收的数据的条数
        if (scpapiListIsNullOrEmpty(json_list)) {
            throw '未接收到数据'
        }
        //2、从body中获取字段
        var error=""
        json_list.forEach(function(item){
            item = JSON.parse(item)
            //校验入参数据
            try {
                //必填项、基本数据校验
                common.check_booking_commission_feedback_params($, item)
                //构造入参和aux
                var order_base_map = createOrderBaseMap($,item);
                var new_rows=common.arrayList()
                new_rows.add(order_base_map.row)
                common.ob_update_progress($,new_rows,order_base_map.aux,"fob_interface")
            } catch (e) {
                error+=e
            }
        })
        if (!common.isNullOrEmpty(error)){
            throw error
        }
        //构造返回数据
        interface_log_map.put("interface_status","10");	//接口状态-正常
        responseData.setCode("200");
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    } catch (e) {
        //构造返回数据
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        responseData.setCode("500");
        responseData.setMessageType("fail");
        responseData.setMessage(e);
    }

    //插入日志表2
    interface_log_map.put("interface_code","booking_commission_feedback");	//接口代码
    interface_log_map.put("interface_name","订舱结果反馈接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SCP");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
    logmsg("==========deliveryPlanSync====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.booking_commission_feedback.user = 'TRINA.EDI'


/*
* 1.接口名称:订舱委托同步
* 2.触发条件:生成订舱委托时触发
* */
common.build_booking_commission_jsonObject = function($,datas,aux){
    logmsg("=======build_booking_commission_jsonObject=======" + datas)
    datas.forEach(function(data){
        var lines=$.queryService.select("order_base_line_query").eq("order_base_gid",data.order_base_gid).findAll()
        var box_volume_lines=$.queryService.select("box_volume_line").eq("order_base_gid",data.order_base_gid).findAll()
        if (lines.length>0){
            lines=create_order_base_gid_lines($,lines)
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
            "order_base_id",data.order_base_gid, //基础订单编号
            "sales_area",data.sales_area, //销售区域
            "customer",data.customer, //客户名称
            "pi_number",data.pi_number, //PI No
            "port_of_departure",data.portofl__location_xid, //起运港
            "destination_port",data.portofd__location_xid, //目的港
            "total_number",data.total_qty, //总数量
            "inco_term_gid",data.inco_term_gid, //贸易条款
            "require_eta",_isNullOrEmpty(aux.require_eta)?null:common.formatDateTime(aux.require_eta, 'yyyy-MM-dd HH:mm:ss'), //要求 ETA
            "require_etd",_isNullOrEmpty(aux.require_etd)?null:common.formatDateTime(aux.require_etd, 'yyyy-MM-dd HH:mm:ss'), //要求 ETD
            "destination_port_free_date",aux.destination_port_free_date,//目的港免箱期
            "booking_commission_date",_isNullOrEmpty(data.booking_commission_date)?common.formatDateTime(common.now(), 'yyyy-MM-dd HH:mm:ss'):common.formatDateTime(data.booking_commission_date, 'yyyy-MM-dd HH:mm:ss'), //委托时间
            "servprov_gid",aux.servprov_xid, //承运商
            "attribute1",data.portofl__attribute7,//起运港国际编码
            "attribute2",data.portofd__attribute7,//目的港国际编码
            "attribute3",null,
            "attribute4",null,
            "attribute5",null,
            "line1",lines,
            "line2",box_volume_lines
        )
        var serv__location_xid=aux.servprov_xid
        var json = common.toJson(c_map)
        logmsg("===========承运商为"+serv__location_xid)
        var url=null;
        if (!common.isNullOrEmpty(serv__location_xid)){
            var url_list=$.queryService.select("serv_url_config").eq("servprov_xid",serv__location_xid).eq("url_type","booking_commission").findAll()
            if (url_list.length>0){
                url=url_list[0].esb_url
                var interface_log_map = common.hashMap();
                var result=""
                try {
                    logmsg("==订舱委托调用承运商入参为:"+json)
                    result =common.serv_booking_commission_api($,url,json,url_list[0].authorization,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                    if (result.code=='200'){
                        interface_log_map.put("interface_status","10");	//接口状态-正常
                        $.queryService.createUpdate("order_base").eq("order_base_gid",data.order_base_gid)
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
                            $.queryService.createUpdate("serv_url_config").eq("servprov_xid", serv__location_xid)
                                .set("authorization", "Bearer "+accessToken).update()
                            result=common.serv_booking_commission_api($,url,json,"Bearer "+accessToken,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                            if (result.code=='200'){
                                interface_log_map.put("interface_status","10");	//接口状态-正常
                                $.queryService.createUpdate("order_base").eq("order_base_gid",data.order_base_gid)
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
                            $.queryService.createUpdate("serv_url_config").eq("servprov_xid", serv__location_xid)
                                .set("authorization", "Bearer "+accessToken).update()
                                result=common.serv_booking_commission_api($,url,json,"Bearer "+accessToken,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                                if (result.code=='200'){
                                interface_log_map.put("interface_status","10");	//接口状态-正常
                                $.queryService.createUpdate("order_base").eq("order_base_gid",data.order_base_gid)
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
                interface_log_map.put("interface_code","booking_commission_sync");	//接口代码
                interface_log_map.put("interface_name","订舱委托同步接口");	//接口描述
                interface_log_map.put("interface_type","HTTP");	//接口类型
                interface_log_map.put("external_system",serv__location_xid+"系统");	//外部系统
                interface_log_map.put("interface_way","发起");	//接口方式
                interface_log_map.put("request_data",json);	//请求报文
                interface_log_map.put("response_data",common.toJson(result));	//响应报文
                interface_log_map.put("insert_user","TRINA.EDI");	//接口插入用户
                $.queryService.insert("interface_log",interface_log_map);
            }
        }

    })


}
//组装基础订单明细数据
function create_order_base_gid_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("line_number",line.order_base_line_xid)
        map.put("source_location_gid",line.source_location_gid)
        map.put("original_location",line.original_location)
        map.put("source_province",line.source_province)
        map.put("source_city",line.source_city)
        map.put("source_destination",line.source_destination)
        map.put("dest_location_gid",line.dest_location_gid)
        map.put("dest_location_name",line.dest_location_name)
        map.put("receiving_province",line.receiving_province)
        map.put("receiving_city",line.receiving_city)
        map.put("destination",line.destination)
        map.put("lot_no",line.lot_no)
        map.put("ctr",line.ctr)
        map.put("type",line.type)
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

//判断list是否为空
function scpapiListIsNullOrEmpty(list) {
    if (list == null || list.size() <= 0) {
        return true;
    }else {
        return false;
    }
}
//订舱结果接口数据校验
common.check_booking_commission_feedback_params= function($,item){
    if(common.isNullOrEmpty(item.order_base_id)){
        throw '基础订单编号为空'
    }else if(common.isNullOrEmpty(item.booking_no)){
        throw '订舱号为空'
    }else if(common.isNullOrEmpty(item.bl_no)){
        throw '提单号为空'
    }else if(common.isNullOrEmpty(item.port_of_load_location_gid)){
        throw '起运港港口代码为空'
    }else if(common.isNullOrEmpty(item.port_of_departure)){
        throw '起运港港口名称为空'
    }else if(common.isNullOrEmpty(item.port_of_dis_location_gid)){
        throw '目的港港口代码为空'
    }else if(common.isNullOrEmpty(item.destination_port)){
        throw '目的港港口名称为空'
    }else if(common.isNullOrEmpty(item.inspection_number_code)){
        throw '船公司代码为空'
    }else if(common.isNullOrEmpty(item.inspection_number)){
        throw '船公司名称为空'
    }else if(common.isNullOrEmpty(item.m_vsl_voy)){
        throw '船名船次为空'
    }else if(common.isNullOrEmpty(item.destination_port_free_date)){
        throw '目的港免箱期为空'
    }else if(common.isNullOrEmpty(item.etd)){
        throw '预计开船日期为空'
    }else if(common.isNullOrEmpty(item.eta)){
        throw '预计到港日期为空'
    }else if(common.isNullOrEmpty(item.epo)){
        throw '预计开港日期为空'
    }
}
//构造订舱确认map
function createOrderBaseMap($,item) {
  var return_map=common.hashMap()
  var order_base_map=common.hashMap()
  order_base_map.put("order_base_gid","TRINA."+item.order_base_id)
  var list=  $.queryService.select("order_base").eq("order_base_gid","TRINA."+item.order_base_id).findAll("status","current_node")
  if (list.length<=0){
      throw '基础订单号为'+item.order_base_id+'的订单在系统中不存在,请检查'
  }else{
      order_base_map.put("status",list[0].status)
      order_base_map.put("current_node",list[0].current_node)
  }

  //23-03-15 gaoyang 增加校验-订舱提单号不能重复
  if (!_isNullOrEmpty(item.booking_no)) {
    var check_booking_no_sql = "select count(1) as countt from tri_order_base where booking_no = '"+ item.booking_no +"' and order_base_gid <> '"+ list[0].order_base_gid +"'";
    logmsg("=======check_booking_no_sql========" + check_booking_no_sql);
    var check_booking_no_list = $.queryService.jdbcTemplate.queryForList(check_booking_no_sql)
    if (check_booking_no_list[0].countt > 0) {
      throw '填写的订舱号['+ item.booking_no +']已存在于其他基础订单'
    }
  }
  if (!_isNullOrEmpty(item.bl_no)) {
    var check_bl_no_sql = "select count(1) as countt from tri_order_base where bl_no = '"+ item.bl_no +"' and order_base_gid <> '"+ list[0].order_base_gid +"'";
    logmsg("=======check_bl_no_sql========" + check_bl_no_sql);
    var check_bl_no_list = $.queryService.jdbcTemplate.queryForList(check_bl_no_sql)
    if (check_bl_no_list[0].countt > 0) {
      throw '填写的提单号['+ item.bl_no +']已存在于其他基础订单'
    }
  }

  var aux=common.hashMap()
  aux.put("event_date",common.now())
  aux.put("inspection_number",item.inspection_number_code)
  aux.put("m_vsl_voy",item.m_vsl_voy)
  aux.put("f_vsl_voy",item.f_vsl_voy)
  aux.put("bl_no",item.bl_no)
  aux.put("booking_no",item.booking_no)
  aux.put("etd",item.etd==null?null:common.parseDateTime(item.etd, 'yyyy-MM-dd HH:mm:ss'))
  aux.put("destination_port_free_date",item.destination_port_free_date)
  aux.put("estimated_pack_time",item.early_pickup_date==null?null:common.parseDateTime(item.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'))
  aux.put("eta",item.eta==null?null:common.parseDateTime(item.eta, 'yyyy-MM-dd HH:mm:ss'))
  aux.put("epo",item.epo==null?null:common.parseDateTime(item.epo, 'yyyy-MM-dd HH:mm:ss'))
  aux.put("epc",item.epc==null?null:common.parseDateTime(item.epc, 'yyyy-MM-dd HH:mm:ss'))
  aux.put("remark",item.booking_remark)
  aux.put("bl_event_code","booking_confirmed")
  return_map.put("row",order_base_map)
  return_map.put("aux",aux)
  return return_map
}


// otm调用logwire接口
httpHandlers.transport_task_to_lg = function($, httpRequest, httpResponse) {
    //传过来运单号
    var shipment_gid = httpRequest.getParameter('SHIPMENT_GID');
    logmsg("========运单号为=======" + shipment_gid);
    var result = common.hashMap();
    var data = common.hashMap();
    var response_data=null
    try {
        //获取提单号
        var booking_no_list=$.queryService.select("shipment").eq("shipment_gid",shipment_gid).findAll("attribute12")
        if (booking_no_list.length<1){
            throw '该运单不存在提单号'
        }
        var shipment_list=$.queryService.select("shipment").eq("attribute12",booking_no_list[0].attribute12).findAll("order_base_gid","shipment_gid","shipment_xid","attribute_number5",
            "attribute12","attribute_date6","attribute_date8","attribute_date2","attribute14","servprov_gid")
        //执行运输任务同步接口
        logmsg("==========111"+shipment_list)
        common.transport_task_synchronization($,shipment_list)
        //构造返回数据
        data.put("code","200");
        data.put("msg","success");
        data.put("description","");
        result.put("result",data)
        response_data = common.toJson(result)
    } catch (e) {
        logmsg("============e==============" +e);
        //构造返回数据
        data.put("code","400");
        data.put("msg","fail");
        data.put("description",e);

        result.put("result", data)
        response_data = common.toJson(result)
    } finally {
        httpResponse.addHeader('Content-Type', 'application/json')
        httpResponse.writer.print(response_data)
    }
}
httpHandlers.transport_task_to_lg.user = 'TRINA.EDI'

/*
* 1.接口名称:运输任务同步
* 2.触发条件: 从otm调用过来
* */
common.transport_task_synchronization = function($,datas){
    var json_list = common.arrayList();
    datas.forEach(function(data){
        var lines=$.queryService.select("shipment_line").eq("shipment_gid",data.shipment_gid).findAll()
        if (lines.length>0){
            lines=create_shipment_line_list($,data.shipment_gid)
        }else{
            lines=null
        }
        var c_map = common.hashMap(
            "sync_identifier",data.push_carrier=='1'?"U":"I",  //同步标识
            "order_base_id",data.order_base_gid, //基础订单编号
            "shipment_id",data.shipment_xid, //运单号
            "transport_mode",data.attribute_number5, //运输方式
            "bl_no",data.attribute12, //提单号
            "booking_no",data.attribute12, //订舱号
            "eta",data.attribute_date8==null?null:common.formatDateTime(data.attribute_date8, 'yyyy-MM-dd HH:mm:ss'), //海运eta
            "etd",data.m_etd==null?null:common.formatDateTime(data.m_etd, 'yyyy-MM-dd HH:mm:ss'), //海运etd
            "early_pickup_date",data.attribute_date2==null?null:common.formatDateTime(data.attribute_date2, 'yyyy-MM-dd HH:mm:ss'), //预计装箱时间
            "remark",data.attribute14, //备注
            "servprov_gid",common.isNullOrEmpty(data.servprov_gid)?null:data.servprov_gid.replace("TRINA.",""), //承运商
            "lines",lines
        )
        json_list.add(c_map)
    })
    //根据承运商分组
    logmsg("=============得到的jsonlist"+common.toJson(json_list))
    var map = json_list.stream().collect(Collectors.groupingBy(function (order_release) {
        return order_release.servprov_gid==null?"":order_release.servprov_gid
    }));
    map.forEach(function (key, list) {
            var ids=get_shipment_ids($,list)
            if(!common.isNullOrEmpty(key)){
                var serv__location_xid=key.replace("TRINA.","")
                var url=null;
                if(common.isNullOrEmpty(serv__location_xid)){
                    throw '订单号为'+ids+'的订单承运商为空,不能进行运输任务同步'
                }
                var url_list=$.queryService.select("serv_url_config").eq("servprov_xid",serv__location_xid).eq("url_type","transportation").findAll()
                if (url_list.length<=0){
                    throw '订单号为'+ids+'的订单承运商没有配置接口地址,不能进行运输任务同步'
                }else{
                    url=url_list[0].esb_url
                }
                var interface_log_map = common.hashMap();
                var result=""
                try {
                    logmsg("==承运商运输任务调用入参为:"+common.toJson(list))
                    result =common.serv_booking_commission_api($,url,common.toJson(list),url_list[0].authorization,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                    if (result.code=='200'){
                        interface_log_map.put("interface_status","10");	//接口状态-正常
                        $.queryService.createUpdate("shipment").eq("shipment_gid",datas.shipment_gid)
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
                            $.queryService.createUpdate("serv_url_config").eq("servprov_xid", serv__location_xid)
                                .set("authorization", "Bearer "+accessToken).update()
                            result=common.serv_booking_commission_api($,url,json,"Bearer "+accessToken,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                            if (result.code=='200'){
                                interface_log_map.put("interface_status","10");	//接口状态-正常
                                $.queryService.createUpdate("shipment").eq("shipment_gid",datas.shipment_gid)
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
                            $.queryService.createUpdate("serv_url_config").eq("servprov_xid", serv__location_xid)
                                .set("authorization", "Bearer "+accessToken).update()
                            result=common.serv_booking_commission_api($,url,json,"Bearer "+accessToken,url_list[0].tenant_id,url_list[0].type,url_list[0].tsl_clientid,url_list[0].tsl_clientsecret)
                            if (result.code=='200'){
                                interface_log_map.put("interface_status","10");	//接口状态-正常
                                $.queryService.createUpdate("shipment").eq("shipment_gid",data.shipment_gid)
                                    .set("push_carrier", "1").update()
                            }else{
                                interface_log_map.put("error_message",result.msg);	//异常信息
                                interface_log_map.put("interface_status","20");	//接口状态-异常
                            }
                        }else{
                            interface_log_map.put("error_message","获取token报错:"+result.msg);	//异常信息
                            interface_log_map.put("interface_status","20");	//接口状态-异常
                        }
                    }
                    else{
                        interface_log_map.put("error_message",result.msg);	//异常信息
                        interface_log_map.put("interface_status","20");	//接口状态-异常
                    }
                }catch (e) {
                    interface_log_map.put("error_message",e);	//异常信息
                    interface_log_map.put("interface_status","20");	//接口状态-异常
                }
                interface_log_map.put("interface_code","transport_task_synchronization");	//接口代码
                interface_log_map.put("interface_name","运输任务同步接口");	//接口描述
                interface_log_map.put("interface_type","HTTP");	//接口类型
                interface_log_map.put("external_system",serv__location_xid+"系统");	//外部系统
                interface_log_map.put("interface_way","发起");	//接口方式
                interface_log_map.put("request_data",common.toJson(list));	//请求报文
                interface_log_map.put("response_data",common.toJson(result));	//响应报文
                interface_log_map.put("insert_user","TRINA.EDI");
                $.queryService.insert("interface_log",interface_log_map);
            }


    })

}


//构造运单明细
function create_shipment_line_list($,shipment_gid) {
    var return_list=common.arrayList()
    var shipmentLines = $.queryService.select("shipment_lineQuery").eq("shipment_gid", shipment_gid).findAll();
    var pod_no=""
    var pod_list=$.queryService.select("lw_pod").eq("shipment_gid",shipment_gid).findAll("pod_no")
    logmsg("=====明细中查到的pod为"+common.toJson(pod_list))
    if (pod_list.length){
        for (var i = 0; i < pod_list.length; i++) {
            pod_no+=pod_list[i].pod_no+"/"
        }
        logmsg("====拼接的pod为"+pod_no)
        pod_no=pod_no.substring(0, pod_no.length-1)
    }
    logmsg("====最后的pod为"+pod_no)
    shipmentLines.forEach(function (line) {
        var line_map=common.hashMap()
        line_map.put("line_id",line.id)
        line_map.put("pod_no",pod_no)
        line_map.put("customer",line.customer)
        line_map.put("gpi_no",line.gpi_no)
        line_map.put("customer_pi_no",line.customer_pi_no)
        line_map.put("source_location_gid",line.sour__location_xid)
        line_map.put("original_location",line.sour__location_name)
        line_map.put("source_province",line.sour__province)
        line_map.put("source_city",line.sour__city)
        line_map.put("source_destination",line.sour__description)
        line_map.put("source_contacts",line.sour__attribute2)
        line_map.put("source_tel",line.sour__attribute3)
        line_map.put("dest_location_gid",line.dest__location_xid)
        line_map.put("dest_location_name",line.dest__location_name)
        line_map.put("receiving_province",line.dest__province)
        line_map.put("receiving_city",line.dest__city)
        line_map.put("destination",line.dest__description)
        line_map.put("dest_contacts",line.dest__attribute2)
        line_map.put("dest_tel",line.sour__attribute3)
        line_map.put("type",line.packaged_item_xid)
        line_map.put("type_specifications",line.type_specifications)
        line_map.put("lot_no",line.lot_no)
        line_map.put("weight",line.weight)
        line_map.put("volume",line.volume)
        line_map.put("qty",line.qty)
        line_map.put("pallets",line.pallets)
        line_map.put("remark",line.remark)
        return_list.add(line_map)
    })
    return return_list
}
//获取运单列表的运单号
function get_shipment_ids($,list) {
  var ids=null;
  list.forEach(function (item) {
     ids=item.shipment_id+"/"
  })
  return ids.substring(0,ids.length()-1)
}
/*
* 1.接口名称: 运输节点接口
* 2.触发条件: 承运商调用节点接口
* */
httpHandlers.transportation_node = function($, httpRequest, httpResponse) {
    logmsg("==========transportation_node====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    //构造日志map
    var interface_log_map = common.hashMap();

    try {
        // 校验接收的数据的条数
        if (scpapiListIsNullOrEmpty(json_list)) {
            throw '未接收到数据'
        }
        //2、从body中获取字段
        var error=""
        var shipment_list=common.arrayList()
        json_list.forEach(function(item){
            item = JSON.parse(item)
            logmsg("=========item==========" + common.toJson(item))

            //校验入参数据
            try {
                //必填项、基本数据校验
                common.check_transportation_node_params($,item)
                var attribute_number4=common.get_attribute_number4($,item).get("attribute_number4")
                logmsg("=========attribute_number4==========" + attribute_number4)

                var parcel_zone=common.get_attribute_number4($,item).get("parcel_zone")
                logmsg("=========attribute_number4==========" + attribute_number4)

                //构造入参和aux
                var map = create_transport_node_list($,item,attribute_number4,parcel_zone);
                logmsg("=========map==========" + map)

                shipment_list.add(map)
                logmsg("=========shipment_list==========" + shipment_list)

            } catch (e) {
                error+=e
                logmsg("=========构造节点报错"+e)
            }
        })
        if (!common.isNullOrEmpty(error)){
            throw error
        }
        logmsg("=======承运商接口的运单信息为"+common.toJson(shipment_list))
        common.sp_update_progress_for_interface($,shipment_list,'fob_interface')
        //构造返回数据
        interface_log_map.put("interface_status","10");	//接口状态-正常
        responseData.setCode("200");
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    } catch (e) {
        //构造返回数据
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        responseData.setCode("500");
        responseData.setMessageType("fail");
        responseData.setMessage(e);
    }

    //插入日志表2
    interface_log_map.put("interface_code","booking_commission_feedback");	//接口代码
    interface_log_map.put("interface_name","订舱结果反馈接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SCP");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
    logmsg("==========deliveryPlanSync====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.transportation_node.user = 'TRINA.EDI'

/*
* 1.接口名称:提单上传
* 2.触发条件:承运商调用
* */
httpHandlers.loading_file_upload = function($, httpRequest, httpResponse) {
    logmsg("==========loading_file_upload====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson结果为==========" + bodyJson)
    var json_item=JSON.parse(bodyJson)

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    var interface_log_map=common.hashMap()
    try {
        //校验参数
        var list=common.check_loading_file_upload_param($,json_item)
        //提单上传
        var image_code=common.get_code_by_url($,json_item.url)
        $.queryService.createUpdate("order_base").eq("order_base_gid", list[0].order_base_gid)
            .set("image_group", image_code)
            .set("on_board_time", common.parseDateTime(json_item.on_board_time, 'yyyy-MM-dd HH:mm:ss'))
            .set("file_upload_time", common.now())
            .set("file_upload_user", "TRINA.EDI")
            .set("loading_upload_status", "1")
            .update()
        list=$.queryService.select("order_base").eq("order_base_gid", list[0].order_base_gid).findAll()
        logmsg("=====list的值为"+common.toJson(list))
        if ((!(common.isNullOrEmpty(list[0].bl_no)||common.isNullOrEmpty(list[0].booking_no))) && list[0].order_type.indexOf("海外")>=0){
            var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
            try {
                //调用提单信息回传接口
                adapterProtocolService.outputs(null, "blInformationReturn", list);
            } catch (e) {
                logmsg("====调用提单信息回传接口报错"+e)
            }
        }
        interface_log_map.put("interface_status","10");	//接口状态-正常
        responseData.setCode(200);
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    }catch (e) {
        //构造返回数据
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        responseData.setCode(500);
        responseData.setMessageType("fail");
        responseData.setMessage(e);
    }

    //插入日志表2
    interface_log_map.put("interface_code","booking_commission_feedback");	//接口代码
    interface_log_map.put("interface_name","承运商提单上传接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","承运商");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
    logmsg("==========loading_file_upload====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.loading_file_upload.user = 'TRINA.EDI'
//运输节点反馈
common.check_transportation_node_params= function($,item){
    if(common.isNullOrEmpty(item.sync_identifier)){
        throw '同步标识为空'
    }else if(common.isNullOrEmpty(item.order_base_id)){
        throw '基础订单号为空'
    }else if(common.isNullOrEmpty(item.shipment_id)){
        throw '运单号为空'
    }
}
//查询运单的运单类型
common.get_attribute_number4= function($,item){
       var map=common.hashMap()
       var list=$.queryService.select("shipment_query").eq("shipment_gid","TRINA."+item.shipment_id).findAll("attribute_number4","parcel_zone")
       if (list.length){
            map.put("attribute_number4",list[0].attribute_number4)
            map.put("parcel_zone",list[0].parcel_zone)
            return  map
       }else{
            throw '使用运单号'+item.shipment_id+"无法查询到运单,请联系管理员"
       }

}
//构造运单节点map
function create_transport_node_list($,item,attribute_number4,parcel_zone) {
  //节点列表信息
  var result_map=common.hashMap()
  var nodes_list=common.arrayList()
  item.node_list.forEach(function (aux) {
        var node_map=common.hashMap()
        node_map.put("event_date",aux.event_date);
        if (aux.bl_event_code_simple=='TVD'){//派车
            if (attribute_number4=='2'){
                node_map.put("car_number",aux.car_number)
                node_map.put("driver",aux.driver)
                node_map.put("driver_tel",aux.driver_tel)
                node_map.put("bl_event_code","truck_vehicle_dispatching")
                node_map.put("early_pickup_date",common.parseDateTime(aux.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'))
            }
        }else if(aux.bl_event_code_simple=='EED'){ //已提空箱
            if (attribute_number4=='2'){
                node_map.put("bl_event_code","empty_equipment_dispatched")
                node_map.put("container_no",aux.containerno)
                node_map.put("lead_seal_number",aux.lead_seal_number)
                node_map.put("empty_container_address",aux.pickup_empty_box_place)
                node_map.put("estimated_pickup_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
            }
        }else if(aux.bl_event_code_simple=='TA'){ //已到厂
            if (attribute_number4=='2'){
                node_map.put("bl_event_code","truck_arrive")
                node_map.put("actual_arrival_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
            }
        }else if(aux.bl_event_code_simple=='TD'){ //仓库已发货
            if (attribute_number4=='2'){
                node_map.put("bl_event_code","truck_departure")
                node_map.put("actual_delivery_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
            }
        }else if(aux.bl_event_code_simple=='TE'){ //进港(到目的地)
            if (attribute_number4=='2' || attribute_number4=='3'){
                node_map.put("bl_event_code","truck_entry")
                node_map.put("actual_dest_port_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                if(!common.isNullOrEmpty(aux.dest_image_addr)){
                    node_map.put("dest_image_addr",common.get_code_by_url($,aux.dest_image_addr))
                }
            }
        }else if(aux.bl_event_code_simple=='EF'){ //异常反馈
            node_map.put("bl_event_code","exception_feedback")
            node_map.put("exception_type",aux.exception_type)
            node_map.put("exception_description",aux.exception_description)
            node_map.put("exception_image_addr",common.get_code_by_url($,aux.exception_image_addr))
        }else if(aux.bl_event_code_simple=='CS'){ //仓库/客户签收
            //签收节点仅仅更新文件，不处理节点
            /*if (parcel_zone!='海外组件' && parcel_zone!='海外料件'){
                node_map.put("bl_event_code","customer_signature")
                node_map.put("customer_sign_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("pod_file",common.save_file_to_pod($,"TRINA."+item.shipment_id,aux.sign_image_addr,aux.sign_number,aux.event_date))
                node_map.put("sign_number",aux.sign_number)
            }*/
            common.save_file_to_pod($,"TRINA."+item.shipment_id,aux.sign_image_addr,aux.sign_number,aux.event_date,parcel_zone)
            //明细仅做标记
            var event_update_map=common.hashMap()
            event_update_map.put("bl_event_code_simple","签收/回单上传");
            event_update_map.put("bl_event_code","签收/回单上传");
            event_update_map.put("data_source","fob_interface");
            event_update_map.put("identify","TRINA.EDI");
            event_update_map.put("shipment_gid","TRINA."+item.shipment_id);
            $.queryService.insert("ship_event",event_update_map);

        }else if(aux.bl_event_code_simple=='AE'){ //装船完成
            if (attribute_number4=='3'){
                node_map.put("bl_event_code","loaded_on_vessel")
                node_map.put("actual_shipment_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }
        }else if(aux.bl_event_code_simple=='VD'){ //开船
            if (attribute_number4=='3'){
                node_map.put("bl_event_code","vessel_departure")
                node_map.put("actual_sail_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }
        }else if(aux.bl_event_code_simple=='VA'){ //到达目的港
            if (attribute_number4=='3'){
                node_map.put("bl_event_code","vessel_arrival")
                node_map.put("actual_arrive_port_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }

        }else if(aux.bl_event_code_simple=='CC'){ //清关完成
            if (attribute_number4=='3'){
                node_map.put("bl_event_code","customs_clearance")
                node_map.put("actual_clearance_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }

        }else if(aux.bl_event_code_simple=='OG'){ //已提重箱
            if (attribute_number4=='3'){
                node_map.put("bl_event_code","out_gate")
                node_map.put("destination_pickup_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }

        }else if(aux.bl_event_code_simple=='EC'){ //已还箱
            if (attribute_number4=='3'){
                node_map.put("bl_event_code","empty_committed")
                node_map.put("back_empty_box_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }
        }
        if (!common.isNullOrEmpty(node_map["bl_event_code"])){
            nodes_list.add(node_map)
        }
  })
  var ship_list=$.queryService.select("shipment").eq("shipment_gid","TRINA."+item.shipment_id).findAll("shipment_gid","current_node","attribute11","attribute9","attribute10","attribute13",
      "user_defined1_icon_gid","order_base_gid","current_node","attribute14","attribute_number4")
  if (ship_list.length>0){
      result_map=ship_list[0]
      result_map.put("traceDetails",nodes_list)
  }else{
      throw item.shipment_id+'的运单在系统中不存在,请检查'
  }
  logmsg("==========组装的map"+common.toJson(result_map))
  return result_map
}


//发生wms按钮触发
httpHandlers.wms_occurs_to_logwire = function($, httpRequest, httpResponse) {
    //传过来运单号
    var shipment_gid = httpRequest.getParameter('SHIPMENT_GID');
    logmsg("========运单号为=======" + shipment_gid);
    logmsg("========发生wms传递的运单号为=======" + shipment_gid);
    //根据运单号查询对应运单信息
    var rows=$.queryService.select("shipment_query").in("attribute_number4","1,3").eq("shipment_gid",shipment_gid).findAll()
    $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("indicator",'Y').update();
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    var error=""
    //国内组件调用公路订阅接口
    var road_sus_list=common.arrayList()
    rows.forEach(function (row) {
        if (row.parcel_zone=='国内组件'){
            road_sus_list.add(row)
        }
    })
    try { //调用装车计划接口并生成日志
        common.resolve_loading_plan_result($, rows)
        //调用公路订阅接口
        if (road_sus_list.length){
            //common.elaneRoadSubscribeCommon($, road_sus_list)
        }
    } catch (e) {
        logmsg("=============发生wms返回错误为"+e)
        error+=e
    }
    /*try { //调用cms报关接口
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        adapterProtocolService.outputs(null, "blInformationSync", rows);
    } catch (e) {
        logmsg("=============调用cms报关接口返回错误为"+e)
        error+=e
    }*/
    if (common.isNullOrEmpty(error)){
        responseData.setCode("200");
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    }else{
        responseData.setCode("200");
        responseData.setMessageType("fail");
        responseData.setMessage(error);
    }
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(responseData));

}
httpHandlers.wms_occurs_to_logwire.user = 'TRINA.EDI'
//otm取消调度
httpHandlers.un_schedule_to_lg = function($, httpRequest, httpResponse) {
    //传过来运单号
    var shipment_gid = httpRequest.getParameter('SHIPMENT_GID');
    logmsg("========取消调度运单号为=======" + shipment_gid);
    //根据运单号查询对应运单信息
    var rows=$.queryService.select("shipment_query").eq("shipment_gid",shipment_gid).findAll()
    if (rows.length){
        rows.forEach(function (row) {
            row.put("push_wms_flag","D")
        })
        try { //调用取消生成装车计划
            common.resolve_loading_plan_result($, rows)
            //调用公路订阅接口？待定
            //common.elaneRoadSubscribeCommon($, rows)
        } catch (e) {
            logmsg("=============otm取消调度接口错误为"+e)
        }
    }
    //查询运单信息
    var shipment_list=$.queryService.select("shipment").eq("shipment_gid",shipment_gid).findAll("order_base_gid","shipment_gid","shipment_xid","attribute_number5",
        "attribute12","attribute_date6","attribute_date8","attribute_date2","attribute14","servprov_gid")
    //执行运输任务同步接口
    logmsg("==========取消批量调度生成运单之后的运单列表"+common.toJson(shipment_list))
    try {
        shipment_list.forEach(function (shipment) {
            shipment.sync_identifier="D"
        })
        common.transport_task_synchronization($, shipment_list)
    } catch (e) {
        logmsg("======取消调度执行运输任务同步接口报错为"+e)
    }
}
httpHandlers.un_schedule_to_lg.user = 'TRINA.EDI'

//批量调度生成运单时调用logwire接口
actions.otm_lg_loading_plan = function($,namespace,request,response){
    var data = request.body.selectedRows[0].header;
    var shipment_gid="TRINA." + data.shipment_xid
    logmsg("========批量调度调用入参为"+common.toJson(data))
    logmsg("========批量调度运单号为"+shipment_gid)
    var transit_port_list=common.arrayList()
    //传过来运单号
    var rows=$.queryService.select("shipment_query").eq("shipment_gid",shipment_gid).in("attribute_number4","1,3").findAll()
    if(rows.size()>0){
        transit_port_list=$.queryService.select("order_base_query").eq("order_base_gid",rows[0].order_base_gid).findAll("transit_port")
    }
    if (transit_port_list.length){
        //海运段运单更新基础订单上的中转港
        $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("indicator",'Y').set("transit_port",transit_port_list[0].transit_port).update();
    }else{
        $.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("indicator",'Y').update();
    }
    //传过来的运单号查对应的order_release是否全部已调度以及对应的基础订单是否是全部发放
    /*var om_list=$.queryService.select("order_movement").eq("shipment_gid",shipment_gid).findAll()
    if (om_list.length){
        var order_release_gid=om_list[0].order_release_gid
        var ob_list= $.queryService.select("order_release").eq("order_release_gid",order_release_gid).findAll("ob_gid")
        if (ob_list.length){
            //查到基础订单号
            var ob_gid=ob_list[0].ob_gid
            var dd_list= $.queryService.select("order_release").eq("ob_gid",ob_gid).findAll("user_defined2_icon_gid")
            logmsg("========批量调度该基础订单号下订单状态为"+common.toJson(dd_list))
            var flag=true;
            dd_list.forEach(function (dd) {
                if (dd.user_defined2_icon_gid!='TRINA.OR_PLANNED'){
                    //存在没有调度完成的or
                    flag=false
                }
            })
            if (flag){
               //该基础订单下or全部调度完成生成运单,判断该基础订单是否全部发放，全部发放则调用报关信息同步接口
               var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",ob_gid).findAll()
               if (ob_list.length>0 && ob_list[0].status=='released' && ob_list[0].order_type.indexOf("海外")>=0 && (ob_list[0].push_cms!='1' || ob_list[0].push_cms!='3' )){
                   //调用报关信息同步接口
                   var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                   logmsg("========批量调度调用报关接口参数为"+common.toJson(ob_list))
                   adapterProtocolService.outputs(null, "blInformationSync", ob_list);
               }
            }

        }
    }*/

    //调用装车计划接口并生成日志
    var push_list=common.arrayList()
    rows.forEach(function (row) {
        /*if (row.parcel_zone=='国内组件' || row.parcel_zone=='海外组件'){
            push_list.add(row)
        }*/
        push_list.add(row)
    })
    var message=""
    try {
        if (push_list.length){
            common.resolve_loading_plan_result($, push_list)
        }
    } catch (e) {
        message=e
    }
    //查询运单信息
    var shipment_list=$.queryService.select("shipment").eq("shipment_gid",shipment_gid).findAll("order_base_gid","shipment_gid","shipment_xid","attribute_number5",
        "attribute12","attribute_date6","attribute_date8","attribute_date2","attribute14","servprov_gid")
    //执行运输任务同步接口
    logmsg("==========批量调度生成运单之后的运单列表"+common.toJson(shipment_list))
    try {
        common.transport_task_synchronization($, shipment_list)
    } catch (e) {
        logmsg("======执行运输任务同步接口报错为"+e)
    }

    if (common.isNullOrEmpty(message)){
        response.code = "200";
        response.data = "调度成功";
    }else{
        response.code = '400';
        response.data = message;
    }
}

//撤销调度生成运单时调用logwire接口
actions.delete_loading_plan = function($,namespace,request,response){
    logmsg("========撤销调度入参为"+common.toJson(request.body))
    var data = request.body.selectedRows[0].header;
    //var shipment_gid="TRINA." + data.shipment_xid
    var shipment_gid=data.shipment_xid
    logmsg("========撤销调度调用入参为"+common.toJson(data))
    logmsg("========撤销调度运单号为"+shipment_gid)
    //传过来运单号
    //var rows=$.queryService.select("shipment_query").eq("shipment_gid",shipment_gid).findAll()

    var row=common.hashMap(
        "push_wms_flag","2",
        "shipment_xid",data.shipment_xid.replace("TRINA.",""),
        "attribute11",""
    )
    var wms_list=common.arrayList()
    wms_list.add(row)
    var message=""
    try {
        //调用wms装车计划删除接口
        common.resolve_loading_plan_result($, wms_list,'delete')
    } catch (e) {
        message+=e
    }
    //传过来的运单号查对应的order_release是否全部已调度以及对应的基础订单是否已推送cms来判断是否需要调用cms报关信息删除接口
    var om_list=$.queryService.select("order_movement").eq("shipment_gid",shipment_gid).findAll()
    if (om_list.length){
        var order_release_gid=om_list[0].order_release_gid
        var ob_list= $.queryService.select("order_release").eq("order_release_gid",order_release_gid).findAll("ob_gid")
        if (ob_list.length){
            //查到基础订单号
            var ob_gid=ob_list[0].ob_gid
            var dd_list= $.queryService.select("order_release").eq("ob_gid",ob_gid).findAll("user_defined2_icon_gid")
            var flag=true;
            logmsg("========撤销调度订单状态为"+common.toJson(dd_list))
            dd_list.forEach(function (dd) {
                if (dd.user_defined2_icon_gid!='TRINA.OR_PLANNED'){
                    //存在没有调度完成的or
                    flag=false
                }
            })
            logmsg("========撤销调度flag"+flag)
            if (!flag){
                //该基础订单下or没有全部调度完成并且该基础订单已推送cms报关信息,那么调用cms报关信息接口删除接口
                var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",ob_gid).findAll()
                if (ob_list.length>0 && ob_list[0].push_cms=='1'){
                    //调用cms报关信息同步删除接口
                    ob_list.forEach(function (ob) {
                        ob.sync_identifier="D"
                    })
                    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                    try {
                        logmsg("========撤销调度list"+common.toJson(ob_list))
                        adapterProtocolService.outputs(null, "blInformationSync", ob_list);
                    } catch (e) {
                        message+=e
                    }
                }
            }

        }
    }
    //拼接调用承运商运输任务接口报文
    var delete_map=common.hashMap(
        "sync_identifier","D",
        "shipment_xid",shipment_gid.replace("TRINA.","")
    )
    var shipment_list=common.arrayList()
    shipment_list.add(delete_map)
    logmsg("===========撤销调度执行运输任务运单列表为"+common.toJson(shipment_list))
    try {
        common.transport_task_synchronization($, shipment_list)
    } catch (e) {
        logmsg("=======撤销调度调用获取运输任务报错:"+e)
    }
    if (common.isNullOrEmpty(message)){
        response.code = "200";
        response.data = "撤销调度成功";
    }else{
        response.code = '400';
        response.data = message;
    }
}
//承运商提单上传接口参数校验
common.check_loading_file_upload_param=function ($,item){
    if (common.isNullOrEmpty(item.order_base_id)){
        throw '基础订单号必填'
    }else if(common.isNullOrEmpty(item.on_board_time)){
        throw 'on_board日期必填'
    }else if(common.isNullOrEmpty(item.url)){
        throw '文件url必填'
    }
    try {
        common.parseDateTime(item.on_board_time, 'yyyy-MM-dd HH:mm:ss')
    } catch (e) {
        throw 'on_board日期格式有误'
    }
    var list=$.queryService.select("order_base_query").eq("order_base_gid","TRINA."+item.order_base_id).findAll("order_base_gid","order_type")
    if(list.size()<=0){
        throw '不存在的订单号:'+item.order_base_id
    }else if(list[0].order_type!='海外组件' && list[0].order_type!='海外料件'){
        throw item.order_base_id+'的订单类型为'+list[0].order_type
    }else{
        return list
    }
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
//基础订单同步到承运商按钮
actions.push_to_servprov = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    rows.forEach(function (row) {
        row.sync_identifier=row.push_carrier=='0'?"I":"D"
        var datas=common.arrayList()
        datas.add(row)
        var aux=common.hashMap()
        aux.put("servprov_xid",row.serv__location_xid)
        aux.put("require_etd",row.require_etd)
        aux.put("require_eta",row.require_eta)
        aux.put("destination_port_free_date",row.destination_port_free_date)
        common.build_booking_commission_jsonObject($,datas,aux)
    })
    //调用订舱委托同步接口
    response.code = "none";
    response.message = "已推送";
}
//运单同步到承运商按钮
actions.shipment_push_to_servprov = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    common.transport_task_synchronization($,rows)
    //调用订舱委托同步接口
    response.code = "none";
    response.message = "已推送";
}