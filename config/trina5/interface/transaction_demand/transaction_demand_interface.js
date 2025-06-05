function logmsg(msg) {
    common.getLogger("**********transaction_demand_interface.js**********").info(msg);
}
//运力需求同步口方法
common.build_transaction_demand_information = function($,datas){
    logmsg("=======build_transaction_demand=======" + datas)
    var json_data = common.arrayList();
    var logwireHost = $.getUserPreferenceService().getString("LogwireHost");
    datas.forEach(function(data){
        var createUserName=$.queryService.select("userQuery").eq("user_gid",data.insert_user).findAll()
        if (createUserName!=null&&createUserName.length>0){
            createUserName=createUserName[0].common_name
        }else{
            createUserName=''
        }
        var file_path1 = data.tender_annex
        logmsg("=======file_pat1"+file_path1)
        var url1 = '';
        if (file_path1 != null && file_path1 != '' && file_path1 != undefined) {
            if (file_path1.indexOf("|")>=0){
                var file_paths1=file_path1.split("|")
                for (var j = 0; j < file_paths1.length; j++) {
                    var file1=file_paths1[j]
                    if (j!=file_paths1.length-1){
                        url1 = url1 + file1.substring(0,file1.indexOf("="))+"|" + logwireHost+'/handler/fileDownload?path=' + file1.substring(file1.indexOf("=")+1)+"|"
                    }else{
                        url1 = url1 + file1.substring(0,file1.indexOf("=")) +"|" + logwireHost+'/handler/fileDownload?path=' + file1.substring(file1.indexOf("=")+1)
                    }
                }
            }else{
                url1 = url1 + file_path1.substring(0,file_path1.indexOf("="))+"|"+  logwireHost+'/handler/fileDownload?path=' + file_path1.substring(file_path1.indexOf("=")+1)
            }
        }
        if(data.is_attachment_bidding=='0'){
            var lines=$.queryService.select("tm_transaction_demand_line_query").eq("transaction_demand_no",data.transaction_demand_no).findAll()
            lines=create_transaction_demand_lines($,lines)
            var c_map = common.hashMap(
                "syncIdentifier",data.push_srm_flag=='1'?"D":(data.push_srm_flag=='2'?'U':'I'),  //同步标识
                "tmsId",data.transaction_demand_no, //TMS运力需求单号
                "sourceDemand",data.data_source, //需求来源
                "executeBu",data.execute_bu, //执行BU
                "totalRecruitmentAmount",data.total_recruitment_amount, //合计招标量
                "transportType",data.transportation_type, //运输类型
                "transportationRequirements",data.transportation_requirements, //运输要求
                "channel",data.channel, //销售类型
                "isAttachment",data.is_attachment_bidding, //是否附件招标
                "projectCode",data.project_id, //项目代码
                "projectName",data.project_code, //项目
                "createUserName",createUserName,
                "expectedRecruitmentVolume",data.expected_recruitment_volume, //预计招标总量
                "technologyAttachments",url1,//技术标附件
                "remark",data.remark,//备注
                "attribute1",'', //预留字段1
                "attribute2",'', //预留字段2
                "attribute3",'', //预留字段3
                "attribute4",'', //预留字段4
                "lines",lines //明细信息
            )
        }else{
            var c_map = common.hashMap(
                "syncIdentifier",data.push_srm_flag=='1'?"D":(data.push_srm_flag=='2'?'U':'I'),  //同步标识
                "tmsId",data.transaction_demand_no, //TMS运力需求单号
                "sourceDemand",data.data_source, //需求来源
                "executeBu",data.execute_bu, //执行BU
                "totalRecruitmentAmount",data.total_recruitment_amount, //合计招标量
                "transportType",data.transportation_type, //运输类型
                "transportationRequirements",data.transportation_requirements, //运输要求
                "channel",data.channel, //销售类型
                "isAttachment",data.is_attachment_bidding, //是否附件招标
                "projectCode",data.project_id, //项目代码
                "projectName",data.project_code, //项目
                "createUserName",createUserName,
                "expectedRecruitmentVolume",data.expected_recruitment_volume, //预计招标总量
                "technologyAttachments",url1,//技术标附件
                "remark",data.remark,//备注
                "attribute1",'', //预留字段1
                "attribute2",'', //预留字段2
                "attribute3",'', //预留字段3
                "attribute4",'' //预留字段4
            )
        }
        json_data.add(c_map)
    })
    var json = common.toJson(json_data)
    logmsg("=====运力需求接口参数为========" + json)
    return json
}
//运力需求明细数据
function create_transaction_demand_lines($,lines) {
    var logwireHost = $.getUserPreferenceService().getString("LogwireHost");
    var list=common.arrayList()
    /*var sourceLocationCode=$.queryService.select("md_location").eq("name",lines[0].source_location_name).findAll();
    var destLocationCode=$.queryService.select("md_location").eq("name",lines[0].dest_location_name).findAll();
    logmsg("=======sourceLocationCode"+sourceLocationCode)
    if(!common.isNullOrEmpty(lines.port_of_source_location_name)){
        var portOfSourceLocationlist=$.queryService.select("md_location").eq("name",lines[0].port_of_source_location_name).findAll();
        var portOfSourceLocationId=portOfSourceLocationlist[0].id
        var portOfSourceLocationCode=portOfSourceLocationlist[0].code
    }else{
        var portOfSourceLocationId=''
        var portOfSourceLocationCode=''
    }
    if(!common.isNullOrEmpty(lines.port_of_dest_location_name)){
        var portOfDestLocationlist=$.queryService.select("md_location").eq("name",lines[0].port_of_dest_location_name).findAll();
        var portOfDestLocationId=portOfDestLocationlist[0].id
        var portOfDestLocationCode=portOfDestLocationlist[0].code
    }else{
        var portOfDestLocationId=''
        var portOfDestLocationCode=''
    }*/
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("lineId",line.id)//明细行ID
        map.put("lineNo",line.transaction_demand_line_no)//行号
        map.put("sourceLocationCode","")//运力需求单号
        map.put("sourceLocationId",line.source_location_id)//起始地ID
        map.put("sourceLocationName",line.source_location_name)//起始地
        map.put("sourceLocationDescription",line.source_location_description)//起始地详细地址
        map.put("productName",line.product_name)//货物名称
        map.put("equipment",line.equipment_name)//车型/箱型
        map.put("packingSpecification",line.packaging_specifications)//包装规格
        map.put("qty",line.quantity)//数量
        map.put("unit",line.unit)//单位
        map.put("maxEquipment",line.max_model)//最大车型
        map.put("hsCode",line.hs_code)//HS CODE
        map.put("usd",line.estimated_value_of_goods)//预计货值（USD）
        map.put("productWeight",line.weight)//货重（KG）
        map.put("portOfSourceLocationId",line.port_of_source_location_id)//起运港/机场ID
        map.put("portOfSourceLocationName",line.port_of_source_location_name)//起运港/机场
        map.put("portOfSourceLocationCode","")
        map.put("portOfDestLocationId",line.port_of_dest_location_id)//目的港/机场ID
        map.put("portOfDestLocationCode","")
        map.put("portOfDestLocationName",line.port_of_dest_location_name)//目的港/机场
        map.put("destLocationId",line.dest_location_id)//收货地ID
        map.put("destLocationCode","")
        map.put("destLocationName",line.dest_location_name)//收货地
        map.put("destLocationDescription",line.dest_location_description)//收货地详细地址
        map.put("isHighspeed",line.is_high_speed)//是否高速
        map.put("incoTerm",line.inco_term)//贸易条款
        map.put("transitStartDate",common.isNullOrEmpty(line.start_time)?null:line.start_time.toString().substring(0,10))//运输开始时间
        map.put("transitEndDate",common.isNullOrEmpty(line.end_time)?null:line.end_time.toString().substring(0,10))//运输截至时间
        map.put("serviceTime",line.transportation_efficiency)//运输时效
        map.put("deliveryTime",common.isNullOrEmpty(line.delivery_time)?null:line.delivery_time.toString().substring(0,10))//货好时间
        map.put("weight",line.quantity_of_goods)//货量（MW）
        map.put("requireEtd",line.require_etd)//客户要求ETD
        map.put("requireEtaPort",line.require_eta_port)//客户要求ETA PORT
        map.put("requireEtaSite",line.require_eta_site)//客户要求ETA SITE
        map.put("remark",line.remark)//备注


        var file_path = line.special_requirements_attachment;
        logmsg("=======file_path"+file_path)
        var url = '';
        if (file_path != null && file_path != '' && file_path != undefined) {
            if (file_path.indexOf("|")>=0){
                var file_paths=file_path.split("|")
                for (var j = 0; j < file_paths.length; j++) {
                    var file=file_paths[j]
                    if (j!=file_paths.length-1){
                        url = url + logwireHost+'/handler/fileDownload?path=' + file.substring(file.indexOf("=")+1)+"|"
                    }else{
                        url = url + logwireHost+'/handler/fileDownload?path=' + file.substring(file.indexOf("=")+1)
                    }
                }
            }else{
                url = url + logwireHost+'/handler/fileDownload?path=' + file_path.substring(file_path.indexOf("=")+1)
            }
        }
        map.put("attachments",url)//特殊要求附件
        map.put("attribute1",'')//attribute1
        map.put("attribute2",'')//attribute2
        map.put("attribute3",'')//attribute3
        list.add(map)
    })
    return list
}

//运力需求状态反馈接口
/**
 * 运力需求结果反馈接口
 * SRM调用TMS接口，实时同步运力需求寻源状态
 *
 **/
actions.transaction_demand_result_feedback = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var rows = JSON.parse(jsonData);
    var head = rows.head;
    var lines = rows.head.lines;
    var message;
    var code;
    logmsg("-----------rows---------"+ common.toJson(rows))
    logmsg("-----------head---------"+ common.toJson(head))
    logmsg("-----------lines---------"+ common.toJson(lines))
    var insert_list=common.arrayList();
    var update_list=common.arrayList();
    try{
        if(!common.isNullOrEmpty(lines)){
            //有明细的
            if (common.isNullOrEmpty(lines[0].lineNo)) {
                code="400"
                message=  '运力需求明细行号不能为空'
            }
            var line =rows.head.lines[0].line
            var transaction_demand_line_no=lines[0].lineNo;
            var transaction_demand_no=head.tmsId;
            for(var i=0;i<line.length;i++){
                var transaction_demand_line1_no=line[i].line_no
            }

            logmsg("----------transaction_demand_line_no----------"+transaction_demand_line_no)
            var tm_transaction_demand_line_list=$.queryService.select("tm_transaction_demand_line").eq("transaction_demand_line_no",transaction_demand_line_no).findAll();
            if(tm_transaction_demand_line_list.length<=0){
                code="400"
                message= '运力需求明细不存在'
            }else{
                logmsg("----------list----------"+common.toJson(tm_transaction_demand_line_list))
                var tm_transaction_demand_line1_list=$.queryService.select("tm_transaction_demand_line1").eq("transaction_demand_line_no",transaction_demand_line_no).eq("transaction_demand_line1_no",transaction_demand_line1_no).findAll();
                if(tm_transaction_demand_line1_list.length<=0){
                    line.forEach(function (data) {
                        var insert_map = common.hashMap();
                        insert_map .put('transaction_demand_line_no',lines[0].lineNo);
                        insert_map .put('transaction_demand_no',head.tmsId);
                        insert_map .put('transaction_demand_line1_no',data.line_no)
                        insert_map .put('sourcing_status',data.srmStatus);
                        insert_map .put('sourcing_way',data.srmType);
                        insert_map .put('srm_no',data.srmNo);
                        insert_map .put('sourcing_qty',data.srmNum);
                        insert_list.add(insert_map)
                    })
                }else{
                    var i=0;
                    line.forEach(function (data) {
                        i=i++
                        var update_map = common.hashMap();
                        update_map .put('transaction_demand_line_no',lines[0].lineNo);
                        update_map .put('transaction_demand_no',head.tmsId);
                        update_map .put('id',tm_transaction_demand_line1_list[i].id);
                        update_map .put('version',tm_transaction_demand_line1_list[i].version);
                        update_map .put('transaction_demand_line1_no',data.line_no)
                        update_map .put('sourcing_status',data.srmStatus);
                        update_map .put('sourcing_way',data.srmType);
                        update_map .put('srm_no',data.srmNo);
                        update_map .put('sourcing_qty',data.srmNum);
                        update_list.add(update_map)
                    })
                }
            }
            if(insert_list.length>0){
                $.queryService.batchInsert("tm_transaction_demand_line1",insert_list)
                code="200";
                message="运力需求结果反馈成功";
            }else if (update_list.length>0){
                logmsg("----------update_list----------"+common.toJson(update_list))
                $.queryService.batchUpdate("tm_transaction_demand_line1", update_list,"sourcing_status","sourcing_way","srm_no","sourcing_qty")
                code="200";
                message="运力需求结果反馈成功";
            }

            //更新运力需求明细状态
            var line1_list=$.queryService.select("tm_transaction_demand_line1").eq("transaction_demand_line_no",transaction_demand_line_no).findAll();
            logmsg("----------line1_list----------"+line1_list.length)
            var line2_list=$.queryService.select("tm_transaction_demand_line1").eq("transaction_demand_line_no",transaction_demand_line_no).eq("sourcing_status","ONGOING").findAll();
            logmsg("----------line2_list----------"+line2_list.length)
            var line3_list=$.queryService.select("tm_transaction_demand_line1").eq("transaction_demand_line_no",transaction_demand_line_no).eq("sourcing_status","COMPLETED").findAll();
            logmsg("----------line2_list----------"+line3_list.length)
            var line4_list=$.queryService.select("tm_transaction_demand_line1").eq("transaction_demand_line_no",transaction_demand_line_no).eq("sourcing_status","CANCEL").findAll();
            logmsg("----------line2_list----------"+line4_list.length)
            if(line1_list.length==line2_list.length){
                $.queryService.createUpdate("tm_transaction_demand_line").eq("transaction_demand_line_no",transaction_demand_line_no)
                    .set("srm_status", "ONGOING").update()
            }
            if(line1_list.length==line3_list.length){
                $.queryService.createUpdate("tm_transaction_demand_line").eq("transaction_demand_line_no",transaction_demand_line_no)
                    .set("srm_status", "COMPLETED").update()
            }
            if(line1_list.length==line4_list.length){
                $.queryService.createUpdate("tm_transaction_demand_line").eq("transaction_demand_line_no",transaction_demand_line_no)
                    .set("srm_status", "CANCEL").update()
            }
            //更新运力需求状态
            var head1_list=$.queryService.select("tm_transaction_demand_line").eq("transaction_demand_line_no",transaction_demand_line_no).findAll();
            logmsg("----------head1_list----------"+head1_list.length)
            var head2_list=$.queryService.select("tm_transaction_demand_line").eq("transaction_demand_line_no",transaction_demand_line_no).eq("srm_status","ONGOING").findAll();
            logmsg("----------head2_list----------"+head2_list.length)
            var head3_list=$.queryService.select("tm_transaction_demand_line").eq("transaction_demand_line_no",transaction_demand_line_no).eq("srm_status","COMPLETED").findAll();
            logmsg("----------head3_list----------"+head3_list.length)
            var head4_list=$.queryService.select("tm_transaction_demand_line").eq("transaction_demand_line_no",transaction_demand_line_no).eq("srm_status","CANCEL").findAll();
            logmsg("----------head4_list----------"+head4_list.length)
            if(head1_list.length==head2_list.length){
                $.queryService.createUpdate("tm_transaction_demand").eq("transaction_demand_no",transaction_demand_no)
                    .set("status", "ONGOING").update()
            }
            if(head1_list.length==head3_list.length){
                $.queryService.createUpdate("tm_transaction_demand").eq("transaction_demand_no",transaction_demand_no)
                    .set("status", "COMPLETED").update()
            }
            if(head1_list.length==head4_list.length){
                $.queryService.createUpdate("tm_transaction_demand").eq("transaction_demand_no",transaction_demand_no)
                    .set("status", "CANCEL").update()
            }
        }else{
            var srm_status="";
            if(head.srmStatus=='招标中'){
                srm_status="ONGOING"
            }else if(head.srmStatus=='已发起'){
                srm_status="INITIATED"
            }else if(head.srmStatus=='已取消'){
                srm_status="CANCELLED"
            }else if(head.srmStatus=='招标完成'){
                srm_status="COMPLETED"
            }else if(head.srmStatus=='作废'){
                srm_status="CANCEL"
            }else{
                srm_status=head.srmStatus
            }
            $.queryService.createUpdate("tm_transaction_demand").eq("transaction_demand_no",head.tmsId)
                .set("status", srm_status).update()
            //没明细的
            code="200";
            message="运力需求结果反馈成功";
        }

        //返回结果
        response.code = code;
        response.message = message;
    }catch (e) {
        // 异常处理
        response.code ="400";
        response.message = e;
    }


    // 插入接口日志
    common.insertInterfaceLogCommon ($,"tm_srm_interface_log","transaction_demand_result_feedback","SRM反馈接口",jsonData,response,"srm")

}