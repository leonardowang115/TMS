function logmsg(msg) {
    common.getLogger("**********cms_interface.js**********").info(msg);
}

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
    $.queryService.insert("tm_cms_interface_log",interface_log_map);
}


//报关信息同步-data转成接口需要参数
common.tmBuildBlInformationSyncJsonObject = function($,datas){
    logmsg("=======报关信息同步接口组装的参数=======" + datas)
    var json_data = common.arrayList();
    datas.forEach(function(data){
        var lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",data.id).findAll();
        //计算托盘数
        //账套使用账套对应的id
        var city_hashset=new java.util.HashSet();
        var ac_set_id=null
        if (lines.length){
            var id_list=$.queryService.select("md_clearing_company_query").eq("code",lines[0].new_ac_set).findAll("erp_id")
            if (id_list.length){
                ac_set_id=id_list[0].erp_id
            }
            lines.forEach(function (line) {
                if (!common.isNullOrEmpty(line.sour__city)){
                    city_hashset.add(line.sour__city)
                }
            })
        }
        var source_location=city_hashset.size()>0?city_hashset.toString().replace("[","").replace("]","").replaceAll(",","/"):null
        //计算加成后费用
        var cost=0
        //币种（运费）赋值
        var currency_type=""
        //计算加成后费用为该基础订单下海运段运单用提单号查询
        var shipmentlist=$.queryService.select("tm_shipment").eq("order_base_no",data.order_base_no).eq("shipment_type","3").findAll()
        shipmentlist.forEach(function (shipment) {
            var cost_list=$.queryService.select("tm_settlement_cost").eq("shipment_no",shipment.shipment_no).eq("currency","USD").eq("rate_item","海运费").findAll("cost","currency")
            if (cost_list.length){
                cost_list.forEach(function (cost_item) {
                    cost+=common.isNullOrEmpty(shipment.hainan_additive_ratio)?parseFloat(cost_item.cost):(parseFloat(cost_item.cost)*parseFloat(shipment.hainan_additive_ratio))
                    currency_type=cost_item.currency
                })
            }
        })
        var source_port=data.portofl__port_code
        var destination_port=data.portofd__port_code
        if (data.inco_term=='FOB'){
            //如果该基础订单贸易条款为FOB,那么接口中起运港传目的港的值,目的港传空
            source_port=data.portofd__port_code
            destination_port=null
        }
        var c_map = common.hashMap(
            "sync_identifier",(data.push_cms=="1" || data.push_cms=="4")?"U":(data.push_cms=="2"?"D":"I"),  //同步标识
            "bl_no",data.booking_no, //传cms以订舱号维度传
            "servprov_gid",data.carrier, //承运商
            "m_vsl_voy",common.isNullOrEmpty(data.f_vsl_voy)?data.m_vsl_voy:data.f_vsl_voy, //船名船次
            "estimated_pack_time",data.early_pickup_date==null?null:common.formatDateTime(data.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'), //预计提货日期
            "etd",common.isNullOrEmpty(data.f_vsl_voy)?(data.etd==null?null:common.formatDateTime(data.etd, 'yyyy-MM-dd HH:mm:ss')):(data.f_etd==null?null:common.formatDateTime(data.f_etd, 'yyyy-MM-dd HH:mm:ss')),
            "estimated_delivery_time",data.eta==null?null:common.formatDateTime(data.eta, 'yyyy-MM-dd HH:mm:ss'), //预计到达日期
            "source_port",source_port, //始发港
            "destination_port",destination_port, //目的港
            "source_location",source_location, //起运地
            "transport_mode",data.transport_mode, //运输模式
            "cost",cost, //加成后费用
            "currency_type",currency_type, //币种(运费）
            "weight",data.total_weight==null?0:data.total_weight, //重量
            "volume",data.total_volume==null?0:data.total_volume, //体积
            "region",data.sales_area, //Region(区域)
            "qty",data.total_count==null?0:data.total_count, //件数
            "ac_set",ac_set_id, //账套
            "order_base_gid",data.order_base_no, //基础订单号
            //"REF_1",data.actual_sail_time==null?null:common.formatDateTime(data.actual_sail_time, 'yyyy-MM-dd HH:mm:ss') ,//实际开船时间
            "REF_1",common.isNullOrEmpty(data.f_vsl_voy)?(data.actual_sail_time==null?null:common.formatDateTime(data.actual_sail_time, 'yyyy-MM-dd HH:mm:ss')):(data.f_atd==null?null:common.formatDateTime(data.f_atd, 'yyyy-MM-dd HH:mm:ss')),
            "REF_2",data.bl_no,  //新增提单号字段
            "REF_3",data.actual_arrive_port_time==null?null:common.formatDateTime(data.actual_arrive_port_time, 'yyyy-MM-dd HH:mm:ss'),//新增实际到港时间
            "REF_4",data.m_vsl_voy
        )
        json_data.add(c_map)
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
    var success_list=common.arrayList()
    var repush_list=common.arrayList()
    request_list.forEach(function (request) {
        update_list.add(request.order_base_gid)
    })
    logmsg("===请求列表为"+common.toJson(request_list))
    if(JSON.parse(result).Success==true){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
        $.queryService.createUpdate("tm_order_base").in("order_base_no",update_list).set("push_cms","1").update()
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
                            success_list.add(request.order_base_gid)
                        }
                    })
                }
                if (item.indexOf(":订舱号已存在")>0){
                    request_list.forEach(function (request) {
                        if (request.bl_no==item.substring(0,item.indexOf(":订舱号已存在"))){
                            repush_list.add(request.order_base_gid)
                        }
                    })
                }
            })
        }
        if (success_list.length){
            $.queryService.createUpdate("tm_order_base").in("order_base_no",success_list).set("push_cms","1").update()
            update_list.removeAll(success_list)
        }
        var push_cms_3=common.arrayList()
        var push_cms_4=common.arrayList()
        if (update_list.length){
            update_list.forEach(function (up_obg) {
                var cms_list= $.queryService.select("tm_order_base").eq("order_base_no",up_obg).findAll("push_cms")
                if (cms_list.length&&(cms_list[0].push_cms=='1' || cms_list[0].push_cms=='4')){
                    push_cms_4.add(up_obg)
                }else{
                    push_cms_3.add(up_obg)
                }
            })
            if (push_cms_3.length){
                logmsg("=====push3"+push_cms_3.length)
                $.queryService.createUpdate("tm_order_base").in("order_base_no",push_cms_3).set("push_cms","3").update()
            }
            if (push_cms_4.length){
                logmsg("=====push4"+push_cms_4.length)
                $.queryService.createUpdate("tm_order_base").in("order_base_no",push_cms_4).set("push_cms","4").update()
            }
        }
        logmsg("====repush_list为"+common.toJson(repush_list))
        var send_email_ob_gid_list=common.arrayList()
        if (repush_list.length){
            var repush_rows=$.queryService.select("tm_order_base_query").in("order_base_no",repush_list).findAll()
            repush_rows.forEach(function (item) {
                item.push_cms='1'
                var list=common.arrayList()
                list.add(item)
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                //调用报关信息同步接口
                var result=adapterProtocolService.outputs(null, "blInformationSync", list);
                if(JSON.parse(result).Success==true){
                    send_email_ob_gid_list.add(item.order_base_gid)
                }
            })
        }
        logmsg("=====要更新邮件表示的基础订单为"+common.toJson(send_email_ob_gid_list))
        if (send_email_ob_gid_list.length){
            //更新基础订单需要发送邮件标识为1
            $.queryService.createUpdate("tm_order_base").in("order_base_no",send_email_ob_gid_list).set("send_email","1").update()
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
    $.queryService.insert("tm_cms_interface_log",interface_log_map);
}

