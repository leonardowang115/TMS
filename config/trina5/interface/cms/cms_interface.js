function logmsg(msg) {
    common.getLogger("**********cms_interface.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");

//提单信息回传接口-data转化jsonObject方法
common.tmbuildBlInformationReturnJsonObject = function($,datas){
    logmsg("=======提单信息回传接口入参为=======" + datas)
    var json_data = common.arrayList();
    var logwireHost = $.getUserPreferenceService().getString("LogwireHost");
    datas.forEach(function(data){
        var image_group = data.image_group;
        logmsg("=======image_group"+image_group)
        var url = '';
        var filename=''
        if (image_group != null && image_group != '' && image_group != undefined) {
            if (image_group.indexOf("|")>=0){
                var image_groups=image_group.split("|")
                for (var j = 0; j < image_groups.length; j++) {
                    var image=image_groups[j]
                    if (j!=image_groups.length-1){
                        url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)+"|"
                        filename+=image.substring(0,image.indexOf("="))+"|"
                    }else{
                        url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)
                        filename+=image.substring(0,image.indexOf("="))
                    }
                }

            }else{
                url = url + logwireHost+'/handler/fileDownload?path=' + image_group.substring(image_group.indexOf("=")+1)
                filename=image_group.substring(0,image_group.indexOf("="))
            }
        }
        logmsg("==========url路径为"+url)
        var c_map = common.hashMap(
            "sync_identifier","I",  //同步标识
            "bl_no",data.bl_no, //提单号
            "booking_no",data.booking_no, //订舱号
            "url",url, //文件下载地址
            "remark","", //备注
            "file_upload_time",data.file_upload_time==null?null:common.formatDateTime(data.file_upload_time, 'yyyy-MM-dd HH:mm:ss'), //代理反馈时间(文件上传时间)
            "on_board_time",data.on_board_time==null?null:common.formatDateTime(data.on_board_time, 'yyyy-MM-dd HH:mm:ss'),
            "clearing_company",data.clearing_company,
            "filename",filename
        )
        json_data.add(c_map)
    })
    var json = common.toJson(json_data)
    return json;
}

//提单信息回传接口-返回数据处理方法
common.tmblInformationReturnResult = function($,requestData,result){
    logmsg("=====提单信息回传接口请求参数==========" + requestData);
    logmsg("=====提单信息回传接口返回数据===============" + result);
    var interface_log_map = common.hashMap();
    var json_result=JSON.parse(result)
    if(json_result.Success){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",json_result.ErrorMessage);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    //插入接口日志记录
    interface_log_map.put("interface_code","blInformationReturn");	//接口代码
    interface_log_map.put("interface_name","提单信息回传接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","CMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",requestData);	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
}


//报关信息同步-data转成接口需要参数
common.tmBuildBlInformationSyncJsonObject = function($,datas){
    //datas为基础订单明细
    logmsg("=======报关信息同步接口组装的参数=======" + common.toJson(datas))
    var json_data = common.arrayList();
    //根据关单号分组,分组发送邮件接口
    var line_map = datas.stream().collect(Collectors.groupingBy(function (row) {
        return row.gd_no==null?"":row.gd_no
    }));
    var ob=$.queryService.select("tm_cmbu_order_base_query").eq("id",datas[0].order_base_id).find()
    //计算加成后费用
    var cost=0
    //币种（运费）赋值
    var currency_type=""
    //计算加成后费用为该基础订单下海运段运单用提单号查询
    var shipmentlist=$.queryService.select("tm_shipment").eq("order_base_no",ob.order_base_no).in("shipment_type","3,5,6").findAll()
    shipmentlist.forEach(function (shipment) {
        var cost_list=$.queryService.select("tm_shipment_cost").eq("shipment_no",shipment.shipment_no).eq("currency","USD").in("rate_item","海运费,海运单票费用").findAll("cost","currency")
        if (cost_list.length){
            cost_list.forEach(function (cost_item) {
                cost+=common.isNullOrEmpty(shipment.hainan_additive_ratio)?parseFloat(cost_item.cost):(parseFloat(cost_item.cost)*parseFloat(shipment.hainan_additive_ratio))
                currency_type=cost_item.currency
            })
        }
    })
    var source_port=ob.portofl__port_code
    var destination_port=ob.portofd__port_code
    if (ob.inco_term=='FOB'){
        //如果该基础订单贸易条款为FOB,那么接口中起运港传目的港的值,目的港传空
        source_port=ob.portofl__port_code
        destination_port=null
    }
    line_map.forEach(function (key,list){
        if(!common.isNullOrEmpty(key)){
            var city_hashset=new java.util.HashSet();
            var ac_set_id=null
            var total_weight=0
            var total_volume=0
            var total_quantity=0
            list.forEach(function(data){
                //计算托盘数
                //账套使用账套对应的id
                if (!common.isNullOrEmpty(data.sour__city)){
                    city_hashset.add(data.sour__city)
                }
                var id_list=$.queryService.select("md_clearing_company_query").eq("code",data.new_ac_set).findAll("erp_id")
                if (id_list.length){
                    ac_set_id=id_list[0].erp_id
                }
                total_weight+=data.net_weight
                total_volume+=data.volume
                total_quantity+=data.quantity
            })
            //计算加成费用,按照重量占比计算
            var item_cost=cost * (total_weight/ob.total_weight)
            var source_location=city_hashset.size()>0?city_hashset.toString().replace("[","").replace("]","").replaceAll(",","/"):null
            var c_map = common.hashMap(
                "sync_identifier",(list[0].bg_cms=="1" || list[0].bg_cms=="4")?"U":(list[0].bg_cms=="2"?"D":"I"),  //同步标识
                "bl_no",key, //传cms以关单号维度传
                "booking_no",ob.booking_no, //传cms以订舱号维度传
                "servprov_gid",common.isNullOrEmpty(ob.carrier_id)?ob.carrier:($.queryService.select("md_party").eq("id",ob.carrier_id).findAll("full_name")[0].full_name), //承运商传全称
                //"m_vsl_voy",ob.bl_type=='大船提单'?ob.m_vsl_voy:ob.f_vsl_voy, //船名船次
                "m_vsl_voy",common.isNullOrEmpty(ob.f_vsl_voy)?ob.m_vsl_voy:ob.f_vsl_voy, //船名船次
                "estimated_pack_time",ob.early_pickup_date==null?null:common.formatDateTime(ob.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'), //预计提货日期
                //"etd",ob.bl_type=='大船提单'?(ob.etd==null?null:common.formatDateTime(ob.etd, 'yyyy-MM-dd HH:mm:ss')):(ob.f_etd==null?null:common.formatDateTime(ob.f_etd, 'yyyy-MM-dd HH:mm:ss')),
                "etd",common.isNullOrEmpty(ob.f_vsl_voy)?(ob.etd==null?null:common.formatDateTime(ob.etd, 'yyyy-MM-dd HH:mm:ss')):(ob.f_etd==null?null:common.formatDateTime(ob.f_etd, 'yyyy-MM-dd HH:mm:ss')),
                "estimated_delivery_time",ob.eta==null?null:common.formatDateTime(ob.eta, 'yyyy-MM-dd HH:mm:ss'), //预计到达日期
                "source_port",source_port, //始发港
                "destination_port",destination_port, //目的港
                "source_location",source_location, //起运地
                "transport_mode",ob.transport_mode, //运输模式
                "cost",item_cost, //加成后费用
                "currency_type",currency_type, //币种(运费）
                "weight",total_weight, //重量
                "volume",total_volume, //体积
                "region",ob.sales_area, //Region(区域)
                "qty",total_quantity, //件数
                "ac_set",ac_set_id, //账套
                "order_base_gid",ob.order_base_no, //基础订单号
                //"REF_1",ob.bl_type=='大船提单'?(ob.actual_sail_time==null?null:common.formatDateTime(ob.actual_sail_time, 'yyyy-MM-dd HH:mm:ss')):(ob.f_atd==null?null:common.formatDateTime(ob.f_atd, 'yyyy-MM-dd HH:mm:ss')),
                "REF_1",common.isNullOrEmpty(ob.f_vsl_voy)?(ob.actual_sail_time==null?null:common.formatDateTime(ob.actual_sail_time, 'yyyy-MM-dd HH:mm:ss')):(ob.f_atd==null?null:common.formatDateTime(ob.f_atd, 'yyyy-MM-dd HH:mm:ss')),
                "REF_2",ob.bl_no,  //新增提单号字段
                "REF_3",ob.actual_arrive_port_time==null?null:common.formatDateTime(ob.actual_arrive_port_time, 'yyyy-MM-dd HH:mm:ss'),//新增实际到港时间
                "REF_4",ob.m_vsl_voy,
                "REF_6",ob.bl_type
            )
            json_data.add(c_map)
        }
    })
    var json = common.toJson(json_data)
    return json;
}

//报关信息同步接口-返回数据处理方法
common.tmBlInformationSyncResult = function($,resultData,result){
    logmsg("=====报关信息同步接口请求参数==========" + resultData);
    logmsg("=====报关信息同步接口返回数据===============" + result);
    var interface_log_map = common.hashMap();
    var request_list=JSON.parse(resultData)
    var update_list=common.arrayList()
    var update_ob_list=common.arrayList()
    var success_list=common.arrayList()
    var success_ob_list=common.arrayList()
    var repush_list=common.arrayList()
    request_list.forEach(function (request) {
        update_list.add(request.bl_no)
        update_ob_list.add(request.order_base_gid)
    })
    logmsg("===请求列表为"+common.toJson(request_list))
    if(JSON.parse(result).Success==true){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
        $.queryService.createUpdate("tm_order_base").in("order_base_no",update_ob_list).set("push_cms","1").update()
        $.queryService.createUpdate("tm_order_base_line").in("gd_no",update_list).set("bg_cms","1").update()
    }else{
        //调用失败
        //先用;  分隔
        var list=JSON.parse(result).ErrorMessage.replaceAll("\\s*","").split(";")
        logmsg("=====报关返回列表为"+common.toJson(list))
        if (list.length){
            list.forEach(function (item) {
                if (item.indexOf(":订舱信息创建成功")>0){
                    request_list.forEach(function (request) {
                        if (request.bl_no==item.substring(0,item.indexOf(":订舱信息创建成功"))){
                            success_list.add(request.bl_no)
                            success_ob_list.add(request.order_base_gid)
                        }
                    })
                }
                if (item.indexOf(":订舱号已存在")>0){
                    request_list.forEach(function (request) {
                        if (request.bl_no==item.substring(0,item.indexOf(":订舱号已存在"))){
                            repush_list.add(request.bl_no)
                        }
                    })
                }
                if(item.indexOf("更新成功")>0){
                    request_list.forEach(function (request) {
                        if (request.bl_no==item.substring(0,item.indexOf(":订舱信息表"))){
                            success_list.add(request.bl_no)
                            success_ob_list.add(request.order_base_gid)
                        }
                    })
                }
            })
        }
        logmsg("=====重新成功列表"+common.toJson(success_list))
        if (success_list.length){
            $.queryService.createUpdate("tm_order_base_line").in("gd_no",success_list).set("bg_cms","1").update()
            update_list.removeAll(success_list)
        }
        if (success_ob_list.length){
            $.queryService.createUpdate("tm_order_base").in("order_base_no",success_ob_list).set("push_cms","1").update()
            update_ob_list.removeAll(success_ob_list)
        }
        var push_cms_3=common.arrayList()
        var push_cms_4=common.arrayList()
        if (update_list.length){
            update_list.forEach(function (up_obg) {
                var cms_list= $.queryService.select("tm_order_base_line").eq("gd_no",up_obg).findAll("bg_cms")
                if (cms_list.length&&(cms_list[0].bg_cms=='1' || cms_list[0].bg_cms=='4')){
                    push_cms_4.add(up_obg)
                }else{
                    push_cms_3.add(up_obg)
                }
            })
            if (push_cms_3.length){
                logmsg("=====push3"+push_cms_3.length)
                $.queryService.createUpdate("tm_order_base_line").in("gd_no",push_cms_3).set("bg_cms","3").update()
            }
            if (push_cms_4.length){
                logmsg("=====push4"+push_cms_4.length)
                $.queryService.createUpdate("tm_order_base_line").in("gd_no",push_cms_4).set("bg_cms","4").update()
            }
        }

        var push_cms_ob_3=common.arrayList()
        var push_cms_ob_4=common.arrayList()
        if (update_ob_list.length){
            update_ob_list.forEach(function (up_obg) {
                var cms_list= $.queryService.select("tm_order_base").eq("order_base_no",up_obg).findAll("push_cms")
                if (cms_list.length&&(cms_list[0].push_cms=='1' || cms_list[0].push_cms=='4')){
                    push_cms_ob_4.add(up_obg)
                }else{
                    push_cms_ob_3.add(up_obg)
                }
            })
            if (push_cms_ob_3.length){
                logmsg("=====push3_ob"+push_cms_ob_3.length)
                $.queryService.createUpdate("tm_order_base").in("order_base_no",push_cms_ob_3).ne("push_cms","1").set("push_cms","3").update()
            }
            if (push_cms_ob_4.length){
                logmsg("=====push4_ob"+push_cms_ob_4.length)
                $.queryService.createUpdate("tm_order_base").in("order_base_no",push_cms_ob_4).ne("push_cms","1").set("push_cms","4").update()
            }
        }
        var send_email_ob_gid_list=common.arrayList()
        logmsg("=====重新推送列表"+common.toJson(repush_list))
        if (repush_list.length){
            var repush_rows=$.queryService.select("tm_order_base_line_query").in("gd_no",repush_list).findAll()
            repush_rows.forEach(function (item) {
                item.bg_cms='1'
            })
            var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
            //调用报关信息同步接口
            var result=adapterProtocolService.outputs(null, "blInformationSync", repush_rows);
            if(JSON.parse(result).Success==true){
                send_email_ob_gid_list.add(repush_rows[0].order_base_id)
            }
        }
        logmsg("=====要更新邮件表示的基础订单为"+common.toJson(send_email_ob_gid_list))
        if (send_email_ob_gid_list.length){
            //更新基础订单需要发送邮件标识为1
            $.queryService.createUpdate("tm_order_base").in("id",send_email_ob_gid_list).set("send_email","1").update()
        }


        interface_log_map.put("error_message",JSON.parse(result).ErrorMessage);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    //插入接口日志记录
    interface_log_map.put("interface_code","logistics_information_feedback");	//接口代码
    interface_log_map.put("interface_name","报关信息同步接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","CMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",resultData);	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
}


//报关结果反馈接口-cms推送到t
httpHandlers.CustomsDeclarationResultFeedback = function ($, httpRequest, httpResponse) {
    logmsg("==========报关结果反馈接口====开始====")

    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)
    var gd_no_list=common.arrayList()
    //构造返回结果
    var data = common.hashMap();
    var interface_log_map = common.hashMap();
    try {
        var count=0
        //2、从body中获取字段,进行遍历
        var result_json_list=common.arrayList()
        json_list.forEach(function(json_map){
            var message=""
            var result_map=common.hashMap()
            json_map = JSON.parse(json_map)
            if (common.isNullOrEmpty(json_map.BL_NO)) {
                //message+=  '第' + (count + 1) + '条提单号不能为空;'
                message=  '提单号不能为空'
            }
            if (common.isNullOrEmpty(json_map.FEEDBACK_STATUS)) {
                //message+= '第' + (count + 1) + '条状态不能为空;'
                message= '状态不能为空'
            }
            var bl_no = json_map.BL_NO;	//关单号
            var feedback_status = json_map.FEEDBACK_STATUS;	//反馈状态
            var check_address = json_map.CHECK_ADDRESS;	//查验地址
            var out_bond_inco_term = common.isNullOrEmpty(json_map.OUT_BOND_INCO_TERM)?json_map.out_bond_inco_term:json_map.OUT_BOND_INCO_TERM	//出口贸易条款
            out_bond_inco_term =common.isNullOrEmpty(out_bond_inco_term)?null:out_bond_inco_term
            var out_bond_ac_set =common.isNullOrEmpty(json_map.REF_1)?null:json_map.REF_1
            if (feedback_status=='查验'&& common.isNullOrEmpty(check_address)){
                //message+= '第' + (count + 1) + '条状态为查验时,查验地址不能为空;'
                message= '状态为查验时,查验地址不能为空'
            }else if(!(feedback_status=='放行' ||feedback_status=='查验'||feedback_status=='已使用台账' ||feedback_status=='已取消台账')){
                //message+=  '第' + (count + 1) + '条状态填写错误;'
                message=  '状态填写错误'
            }
            var list=$.queryService.select("tm_order_base_line").eq("gd_no",bl_no).findAll("id");
            if (list.length<=0){
                //message+=  '第' + (count + 1) + '条提单号:'+bl_no+'在系统中查不到;'
                message=  '提单号在系统中查不到'
            }else{
                json_map.feedback_time=common.isNullOrEmpty(json_map.FEEDBACK_TIME)?null:common.parseDateTime(json_map.FEEDBACK_TIME, 'yyyy-MM-dd HH:mm:ss')
                json_map.feedback_status=feedback_status
                json_map.remark=json_map.REMARK
                json_map.check_address=check_address
                //进行更新操作
                $.queryService.createUpdate("tm_order_base_line").eq("gd_no", bl_no)
                    .set("feedback_status", feedback_status)
                    .set("check_address", check_address)
                    .set("feedback_time", json_map.feedback_time)
                    .set("remark", json_map.remark)
                    .set("out_bond_inco_term",out_bond_inco_term)
                    .set("out_bond_ac_set",out_bond_ac_set)
                    .update()
                //订单明细出口贸易条款更新
                $.queryService.createUpdate("tm_order_release_line").eq("gd_no", bl_no)
                    .set("out_bond_inco_term",out_bond_inco_term)
                    .set("out_bond_ac_set",out_bond_ac_set)
                    .update()
                //运单的也要更新
                $.queryService.createUpdate("tm_shipment_line").eq("gd_no", bl_no)
                    .set("out_bond_inco_term",out_bond_inco_term)
                    .set("out_bond_ac_set",out_bond_ac_set)
                    .update()
                gd_no_list.add(bl_no)
            }
            if (!common.isNullOrEmpty(message)){
                count++
                result_map.put("messsage",message)
                result_map.put("code",500)
                result_map.put("id",json_map.ID)
                result_map.put("bl_no",json_map.BL_NO)
            }else{
                result_map.put("messsage",null)
                result_map.put("code",200)
                result_map.put("id",json_map.ID)
                result_map.put("bl_no",json_map.BL_NO)
            }
            result_json_list.add(result_map)
        })
        if (count>0){
            throw common.toJson(result_json_list)
        }else{
            //构造返回数据
            data.put("messageType",'S');
            data.put("message", 'success');
            data.put("code", 200);
            var response_data = common.toJson(data)
            logmsg("=========json=========" + response_data);
            interface_log_map.put("interface_status","10");	//接口状态-正常
        }
    } catch (e) {
        //构造返回数据
        data.put("messageType","F");
        logmsg("======catch===e=========" + typeof e);
        var errorMsg = "";
        if (e instanceof Error) {
            errorMsg = e.getMessage();
        } else if(typeof e =='string')  {
            try {
                errorMsg = JSON.parse(e); // 尝试解析
            } catch (parseErr) {
                errorMsg = e.toString(); // 解析失败时兜底
            }
        }else{
            errorMsg = e.toString();
        }
        data.put("message", errorMsg);
        data.put("code", 500);
        var response_data = common.toJson(data)
        interface_log_map.put("error_message",typeof errorMsg =='object'?common.toJson(errorMsg):errorMsg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    //插入日志表
    interface_log_map.put("interface_code","CustomsDeclarationResultFeedback");	//接口代码
    interface_log_map.put("interface_name","报关结果反馈接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","CMS");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",response_data);	//响应报文
    try {
        $.queryService.insert("tm_cms_interface_log", interface_log_map);
    } catch (e) {
        logger.error(e.getMessage(), e)
        logmsg("====存储日志表报错"+e)
    }
    if(gd_no_list.size()>0){
        var sl_list=$.queryService.select("tm_shipment_line_with_sp").in("gd_no",gd_no_list).findAll()
        var config_all_list=$.queryService.select("md_transaction_path_match_ac_set").findAll()
        var update_list=common.arrayList()
        var product_list=$.queryService.select("md_product_query").eq("type","靠架").findAll()
        sl_list.forEach(function (line){
            product_list.forEach(function (product){
                if(product.code==line.product_code && !common.isNullOrEmpty(line.gpi)){
                    //是靠架的物料,使用相同gpi下其他的交易路径
                    var sales_route_list=$.queryService.select("tm_shipment_line_with_sp").eq("sp__bl_no",line.sp__bl_no).eq("gpi",line.gpi).isNotNull("sales_route").findAll("sales_route")
                    logmsg("====交易路径结果"+common.toJson(sales_route_list))
                    if(sales_route_list.size()>0){
                        line.sales_route=sales_route_list[0].sales_route
                    }
                }
            })
            if(!common.isNullOrEmpty(line.sales_route) && !common.isNullOrEmpty(line.out_bond_inco_term)){
                //匹配结算公司
                line.ac_set=common.get_ac_set_by_trans_path($,line.sales_route,line.out_bond_inco_term,line.customer_inco_term,line,config_all_list)
                line.ac_set_source="匹配"
                update_list.add(line)
            }
        })
        if(update_list.size()>0){
            logmsg("要更新的运单明细为"+common.toJson(update_list))
            $.queryService.batchUpdate("tm_shipment_line",update_list,"ac_set","ac_set_source");
        }
    }
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(response_data);
    logmsg("==========报关结果反馈接口====结束====")
}
httpHandlers.CustomsDeclarationResultFeedback.user = 'DEFAULT.EDI'

/*定时任务获取cms的提单文件*/
//TMS-CMS-BLfiles-TASK
tasks.tmGetPodFromCmsTask = function($, taskContext, args) {
    var list = common.arrayList();
    var interface_log_map = common.hashMap();
    try {
        var datas = common.tmSelectDataGetPodFromCms($, list);

        if (!common.isNullOrEmpty(datas)) {
            var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
            var result_json=adapterProtocolService.outputs(null,"getPodFromCms",datas);
            var json = common.buildJsonGetPodFromCms($,datas)
            logmsg("============result_json===" +result_json);
            logmsg("=============json=======" + json);

            var result = JSON.parse(result_json)
            var success = result.Success;
            var errorMessage = result.ErrorMessage;
            var result_data1 = result.Data1;
            logmsg("============result===" + result);
            logmsg("=============success=======" + success);
            logmsg("============errorMessage===" + errorMessage);
            logmsg("============result_data1===" + result_data1);
            if(success == true || success == 'true'){
                //调用成功--全部成功
                interface_log_map.put("interface_status","10");	//接口状态-正常
            }else{
                //调用失败--部分失败
                interface_log_map.put("error_message",errorMessage);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
            }
            try {
                // 处理成功数据，更新状态
                var result_map = JSON.parse(result_data1)
                result_map.forEach(function (result_data11) {
                    logmsg("============result_data11===" +result_data11);
                    var code = result_data11.CODE;
                    var bl_no = result_data11.BL_NO;
                    var on_board_time = result_data11.ON_BOARD_TIME;
                    var remake = result_data11.REMAKE;
                    var address = result_data11.ADDRESS;
                    logmsg("============address===" +address);
                    var image_group = '';
                    var error_msg = result_data11.ERROR_MSG;
                    if (!common.isNullOrEmpty(address)) {
                        logmsg("============address==222=" + address);
                        // var address_date = JSON.parse(address)
                        address.forEach(function (image_url){
                            //文件处理
                            // 1、接收到图片url
                            var urlpath = image_url.URL
                            logmsg("============urlpath===" + urlpath);
                            var UUID = Java.type("java.util.UUID");
                            //图片流数组
                            var bytes = common.arrayList();
                            var names = common.arrayList();
                            // 2、构造文件信息
                            var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
                            var filenamelist = common.arrayList();
                            filenamelist = urlpath.split("/");
                            logmsg("=========filenamelist=========" + filenamelist)
                            var filename = filenamelist[filenamelist.length - 1];
                            logmsg("=========filename=========" + filename)
                            var ft = filename.split(".")[filename.split(".").length-1];
                            var url_code = fileid+"."+ft;
                            var external_code = fileid+"."+ft;
                            var filename_code = filename + "=" + url_code;
                            logmsg("=========code=========" + url_code)
                            logmsg("=========filename_code=========" + filename_code)
                            // 3、根据文件url获取文件流
                            var urlpath2 = '';
                            for (var i = 0; i < filenamelist.length; i++) {
                                if (i == filenamelist.length-1) {
                                    urlpath2 = urlpath2 + filenamelist[i]
                                }else {
                                    urlpath2 = urlpath2 + filenamelist[i] + '/';
                                }
                            }
                            logmsg("=========urlpath2=========" + urlpath2)
                            var conn = common.getStreamByUrlPath(urlpath2);
                            // logmsg("=========conn=====22====" + conn)
                            var inStream = conn.getInputStream();
                            // logmsg("=========inStream=========" + inStream)
                            var count = conn.getContentLength();
                            // logmsg("=========count=========" + count)
                            var contentType = conn.getContentType();
                            logmsg("=========contentType=========" + contentType)

                            var ByteArrayType = Java.type("byte[]");
                            var byte = new ByteArrayType(1024);
                            var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");
                            var out = new ByteArrayOutputStream(1024);
                            var size = 0;
                            //读文本到最后一行为-1时，退出
                            while ((size = inStream.read(byte)) != -1) {
                                out.write(byte, 0, size);
                            }
                            var map =common.hashMap();
                            map.put("code",url_code);
                            map.put("data",out.toByteArray());
                            $.queryService.insert("document_storage",map);
                            logmsg("=========map========" + map)
                            var document1 =common.hashMap();
                            document1.put("code",url_code);
                            document1.put("external_code",external_code);
                            document1.put("filename",filename);
                            document1.put("mime",contentType);
                            document1.put("size",out.toByteArray().length);
                            $.queryService.insert("document",document1);
                            logmsg("=========document1========" + document1);
                            image_group = (image_group == '') ? filename_code : (image_group + '|' + filename_code)
                            logmsg("=========image_group=====22===" + image_group)
                        });
                    }

                    for (var i = 0; i < datas.length; i++) {
                        logmsg("=========datas[i].cms_bl_no========" + datas[i].cms_bl_no)
                        logmsg("=========bl_no========" + bl_no)
                        logmsg("=========datas[i].cms_bl_no == bl_no=======" + (datas[i].cms_bl_no.trim() == bl_no.trim()))
                        logmsg("=========typeof 1=======" + typeof datas[i].cms_bl_no)
                        logmsg("=========typeof 2=======" + typeof bl_no)

                        if (datas[i].cms_bl_no.trim() == bl_no.trim()) {
                            logmsg("=========code=======" + code)
                            logmsg("=========code == 200 || code == '200'=======" + (code == 200 || code == '200'))
                            logmsg("=========code.toString()=======" + code.toString())

                            if (code == 200 || code == '200') {
                                // 正常
                                var order_base_no = datas[i].order_base_no;
                                var update_sql = "update tri_tm_order_base set image_group = '"+ image_group +"',on_board_time = to_date('"+ on_board_time +"', 'yyyy-MM-dd HH24:mi:ss'),file_upload_time = sysdate-1/3,loading_upload_status='1' where order_base_no = '"+ order_base_no +"'";
                                logmsg("=========update_sql========" + update_sql)
                                $.queryService.jdbcTemplate.update(update_sql);
                            }else {
                                // 异常-不处理
                            }
                            datas.remove(i);
                            break;
                        }
                    }
                })
            } catch (e) {
                interface_log_map.put("error_message",e);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
            }
            interface_log_map.put("interface_code","getPodFromCMS");	//接口代码
            interface_log_map.put("interface_name","获取CMS提单数据");	//接口描述
            interface_log_map.put("interface_type","HTTP");	//接口类型
            interface_log_map.put("external_system","CMS");	//外部系统
            interface_log_map.put("interface_way","发起");	//接口方式
            interface_log_map.put("request_data",json);	//请求报文
            interface_log_map.put("response_data",result_json);	//响应报文
            $.queryService.insert("tm_interface_log",interface_log_map);
        }else {
            interface_log_map.put("error_message","无请求数据");	//异常信息
            interface_log_map.put("interface_status","10");	//接口状态-异常
            interface_log_map.put("interface_code","getPodFromCMS");	//接口代码
            interface_log_map.put("interface_name","获取CMS提单数据");	//接口描述
            interface_log_map.put("interface_type","HTTP");	//接口类型
            interface_log_map.put("external_system","CMS");	//外部系统
            interface_log_map.put("interface_way","发起");	//接口方式
            interface_log_map.put("request_data","");	//请求报文
            interface_log_map.put("response_data","");	//响应报文
            $.queryService.insert("tm_interface_log",interface_log_map);
        }
    } catch (e) {
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        interface_log_map.put("interface_code","getPodFromCMS");	//接口代码
        interface_log_map.put("interface_name","获取CMS提单数据");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","CMS");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data","调用失败");	//请求报文
        interface_log_map.put("response_data","");	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    }
}

//获取cms提单文件查询sql
common.tmSelectDataGetPodFromCms = function($, list) {
    logmsg("======查询sql====开始==");
    var datas = common.arrayList();

    var order_base_sql = "SELECT order_base_no, cms_bl_no, bl_no, booking_no"
        +" FROM (select ob.order_base_no,(case when ob.booking_no is null then ob.bl_no else ob.booking_no end) cms_bl_no,ob.bl_no,ob.booking_no"
        +" from tri_tm_order_base ob"
        +" where ob.loading_upload_status in ('0', '3')" //0-未上传、1-已上传、2-已提交、3-被驳回
        +" and (ob.bl_no is not null or ob.booking_no is not null)"
        +" and ob.inco_term= 'FOB')";
    var order_base = $.queryService.jdbcTemplate.queryForList(order_base_sql);
    logmsg("=============查询sql未================" + order_base_sql);
    logmsg("=============查到结果为============" + order_base);
    logmsg("=============order_base.length============" + order_base.length);

    datas.addAll(order_base);
    logmsg("======selectDataGetPodFromCms======" + datas.length);
    if(datas!=null && datas.size()>0){
        return datas
    }else{
        return null
    }
}

common.buildJsonGetPodFromCms = function($,datas){
    logmsg("=======buildJsonGetPodFromCms====datas.length===" + datas.length);
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var c_map = common.hashMap(
            "bl_no",data.cms_bl_no
        )
        json_data.add(c_map)
    })
    var json = common.toJson(json_data)
    logmsg("====json=======" + json)
    return json;
}


//提单柜号信息回传接口-data转化jsonObject方法
common.tmbuildBlLotInformationReturnJsonObject = function($,datas){
    logmsg("=======提单柜号信息回传接口入参为=======" + datas)
    var json_data = common.arrayList();
    datas.forEach(function(data){
        var c_map = common.hashMap(
            "SYNC_IDENTIFIER",data.push_cms=='0'?"I":(data.push_cms=='1'?"U":data.push_cms),  //同步标识
            "LINE_ID",data.order_base_line_no, //提单号
            "BOOKING_NO",data.ob__booking_no, //订舱号
            "PRODUCT",data.product_name, //产品
            "POWER",data.power, //功率
            "LOT_NO",data.lot_no, //柜号
            "QTY_T",data.qty,
            "G_PI_NO",data.gpi_no,
            "GROSS_WT",data.net_weight,
            "ENTRY_ID",data.gd_no,
            "VOLUME",data.volume
        )
        json_data.add(c_map)
    })
    var json = common.toJson(json_data)
    return json;
}


//提单柜号信息回传接口-返回数据处理方法
common.tmBlLotInformationReturnResult = function($,requestData,result){
    logmsg("=====提单柜号信息回传接口请求参数==========" + requestData);
    logmsg("=====提单柜号信息回传接口返回数据===============" + result);
    var interface_log_map = common.hashMap();
    //result = result.toString().replaceAll("\"", "");
    logmsg("=====提单柜号信息回传接口处理返回数据===============" + result);
    var json_resul =JSON.parse(JSON.parse(result).Data1)
    var order_base_line_no_list=common.arrayList()
    json_resul.forEach(function (json){
        if(json.SYN_STATUS!='false'){
            order_base_line_no_list.add(json.LINE_ID)
        }
    })
    if(order_base_line_no_list.size()>0){
        //要更新的基础订单明细为
        logmsg("=====提单柜号推送成功的列表为===============" + common.toJson(order_base_line_no_list));
        $.queryService.createUpdate("tm_order_base_line").in("order_base_line_no",order_base_line_no_list).set("push_cms","1").update()
    }
    if(JSON.parse(result).Success){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",JSON.parse(result).ErrorMessage);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    //插入接口日志记录
    interface_log_map.put("interface_code","blLotInformationReturnResult");	//接口代码
    interface_log_map.put("interface_name","提单柜号信息回传接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","CMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",requestData);	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
}